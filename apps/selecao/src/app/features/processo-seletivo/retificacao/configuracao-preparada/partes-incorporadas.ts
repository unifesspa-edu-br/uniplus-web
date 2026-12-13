import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoRegraDeComprovacao,
} from '@uniplus/shared-data/selecao';

type Documento = DocumentoDaConfiguracao;
type Vinculo = { readonly faseChave?: string; readonly etapaChave?: string };

function partesComChaveNaoPublicada<T>(
  base: readonly T[],
  preparados: readonly T[],
  chave: (item: T) => string,
): T[] {
  const existentes = new Set(base.map(chave));
  return preparados.filter((item) => !existentes.has(chave(item)));
}

function vinculado(
  item: Vinculo,
  fases: ReadonlySet<string>,
  etapas: ReadonlySet<string>,
): boolean {
  return (
    (item.faseChave !== undefined && fases.has(item.faseChave)) ||
    (item.etapaChave !== undefined && etapas.has(item.etapaChave))
  );
}

function referenciasDaRegra(regra: DocumentoDaConfiguracaoRegraDeComprovacao): string[] {
  return [
    ...(regra.exigenciaChave ? [regra.exigenciaChave] : []),
    ...(regra.itens ?? []).flatMap(referenciasDaRegra),
  ];
}

function regrasNovas(preparada: Documento, chaves: ReadonlySet<string>) {
  return (preparada.documentosExigidos?.regrasDeComprovacao ?? []).filter((regra) =>
    referenciasDaRegra(regra).some((chave) => chaves.has(chave)),
  );
}

function fasesNaoPublicadas(base: Documento, preparada: Documento) {
  return partesComChaveNaoPublicada(
    base.cronograma?.fases ?? [],
    preparada.cronograma?.fases ?? [],
    (fase) => fase.chave,
  );
}

function locaisNovos(base: Documento, preparada: Documento) {
  const fases = fasesNaoPublicadas(base, preparada);
  const etapas = partesComChaveNaoPublicada(
    base.etapas ?? [],
    preparada.etapas ?? [],
    (etapa) => etapa.chave,
  );
  const chavesDeFase = new Set(fases.map((fase) => fase.chave));
  const chavesDeEtapa = new Set(etapas.map((etapa) => etapa.chave));
  return {
    fases,
    etapas,
    pertence: (item: Vinculo) => vinculado(item, chavesDeFase, chavesDeEtapa),
  };
}

function formulariosNovos(
  base: Documento,
  preparada: Documento,
  pertence: (item: Vinculo) => boolean,
  codigosReferenciados: ReadonlySet<string>,
) {
  return partesComChaveNaoPublicada(
    base.formularios ?? [],
    preparada.formularios ?? [],
    (formulario) => formulario.codigo,
  ).filter((item) => pertence(item) || codigosReferenciados.has(item.codigo));
}

function codigosDeFormulario(valor: unknown): Set<string> {
  if (Array.isArray(valor)) return new Set(valor.flatMap((item) => [...codigosDeFormulario(item)]));
  if (valor === null || typeof valor !== 'object') return new Set();
  return new Set(
    Object.entries(valor).flatMap(([nome, filho]) =>
      nome === 'formularioCodigo' && typeof filho === 'string'
        ? [filho]
        : [...codigosDeFormulario(filho)],
    ),
  );
}

function documentosNovos(
  base: Documento,
  preparada: Documento,
  pertence: (item: Vinculo) => boolean,
) {
  const exigencias = partesComChaveNaoPublicada(
    base.documentosExigidos?.exigencias ?? [],
    preparada.documentosExigidos?.exigencias ?? [],
    (exigencia) => exigencia.chave,
  ).filter(pertence);
  const regras = regrasNovas(preparada, new Set(exigencias.map((item) => item.chave)));
  return { exigencias, regras };
}

export function incorporarPartes(
  base: Documento,
  preparada: Documento,
): { documento: Documento; incorporado: string[]; inclusoes: Inclusoes } {
  const { fases, etapas, pertence } = locaisNovos(base, preparada);
  const { exigencias, regras } = documentosNovos(base, preparada, pertence);
  const codigos = codigosDeFormulario([...fases, ...etapas, ...exigencias]);
  const formularios = formulariosNovos(base, preparada, pertence, codigos);
  const motivos = (preparada.motivosDeDecisao ?? []).filter(pertence);
  const inclusoes = { fases, etapas, formularios, exigencias, regras, motivos };
  return composicaoDasInclusoes(base, inclusoes);
}

function composicaoDasInclusoes(base: Documento, inclusoes: Inclusoes) {
  return {
    documento: montarDocumento(base, inclusoes),
    incorporado: nomesDasInclusoes(inclusoes),
    inclusoes,
  };
}

export interface Inclusoes {
  fases: NonNullable<NonNullable<Documento['cronograma']>['fases']>;
  etapas: NonNullable<Documento['etapas']>;
  formularios: NonNullable<Documento['formularios']>;
  exigencias: NonNullable<NonNullable<Documento['documentosExigidos']>['exigencias']>;
  regras: NonNullable<NonNullable<Documento['documentosExigidos']>['regrasDeComprovacao']>;
  motivos: NonNullable<Documento['motivosDeDecisao']>;
}

export function montarDocumento(base: Documento, inclusoes: Inclusoes): Documento {
  return {
    ...base,
    ...acrescentarLocais(base, inclusoes),
    ...acrescentarDocumentos(base, inclusoes),
  };
}

function acrescentarLocais(base: Documento, inclusoes: Inclusoes): Partial<Documento> {
  return {
    ...(inclusoes.fases.length && {
      cronograma: {
        ...base.cronograma,
        fases: [...(base.cronograma?.fases ?? []), ...inclusoes.fases],
      },
    }),
    ...(inclusoes.etapas.length && { etapas: [...(base.etapas ?? []), ...inclusoes.etapas] }),
    ...(inclusoes.motivos.length && {
      motivosDeDecisao: [...(base.motivosDeDecisao ?? []), ...inclusoes.motivos],
    }),
  };
}

function acrescentarDocumentos(base: Documento, inclusoes: Inclusoes): Partial<Documento> {
  return {
    ...(inclusoes.formularios.length && {
      formularios: [...(base.formularios ?? []), ...inclusoes.formularios],
    }),
    ...acrescentarExigencias(base, inclusoes),
  };
}

function acrescentarExigencias(base: Documento, inclusoes: Inclusoes): Partial<Documento> {
  if (!inclusoes.exigencias.length && !inclusoes.regras.length) return {};
  return {
    documentosExigidos: {
      ...base.documentosExigidos,
      exigencias: [...(base.documentosExigidos?.exigencias ?? []), ...inclusoes.exigencias],
      regrasDeComprovacao: [
        ...(base.documentosExigidos?.regrasDeComprovacao ?? []),
        ...inclusoes.regras,
      ],
    },
  };
}

function nomesDasInclusoes(inclusoes: Inclusoes): string[] {
  return [
    ...(inclusoes.fases.length ? ['Fases'] : []),
    ...(inclusoes.etapas.length ? ['Etapas'] : []),
    ...(inclusoes.fases.some((fase) => fase.bancasRequeridas?.length) ||
    inclusoes.etapas.some((etapa) => etapa.bancas?.length)
      ? ['Bancas']
      : []),
    ...(inclusoes.formularios.length ? ['Formulários'] : []),
    ...(inclusoes.exigencias.length ? ['Exigências'] : []),
    ...(inclusoes.regras.length ? ['Regras de comprovação'] : []),
    ...(inclusoes.motivos.length ? ['Motivos de decisão'] : []),
  ];
}
