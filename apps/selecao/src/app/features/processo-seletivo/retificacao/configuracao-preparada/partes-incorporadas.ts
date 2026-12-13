import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoRegraDeComprovacao,
} from '@uniplus/shared-data/selecao';

type Documento = DocumentoDaConfiguracao;
type Vinculo = { readonly faseChave?: string; readonly etapaChave?: string };

function novos<T>(base: readonly T[], preparados: readonly T[], chave: (item: T) => string): T[] {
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

function regrasNovas(base: Documento, preparada: Documento, chaves: ReadonlySet<string>) {
  const anteriores = base.documentosExigidos?.regrasDeComprovacao ?? [];
  return (preparada.documentosExigidos?.regrasDeComprovacao ?? []).filter((regra) => {
    const referencias = referenciasDaRegra(regra);
    return (
      referencias.some((chave) => chaves.has(chave)) &&
      !anteriores.some((anterior) =>
        referenciasDaRegra(anterior).some((chave) => referencias.includes(chave)),
      )
    );
  });
}

function locaisNovos(base: Documento, preparada: Documento) {
  const fases = novos(
    base.cronograma?.fases ?? [],
    preparada.cronograma?.fases ?? [],
    (fase) => fase.chave,
  );
  const etapas = novos(base.etapas ?? [], preparada.etapas ?? [], (etapa) => etapa.chave);
  const pertence = (item: Vinculo) =>
    vinculado(
      item,
      new Set(fases.map((fase) => fase.chave)),
      new Set(etapas.map((etapa) => etapa.chave)),
    );
  return { fases, etapas, pertence };
}

function formulariosNovos(
  base: Documento,
  preparada: Documento,
  pertence: (item: Vinculo) => boolean,
) {
  return novos(
    base.formularios ?? [],
    preparada.formularios ?? [],
    (formulario) => formulario.codigo,
  ).filter(pertence);
}

function documentosNovos(
  base: Documento,
  preparada: Documento,
  pertence: (item: Vinculo) => boolean,
) {
  const exigencias = novos(
    base.documentosExigidos?.exigencias ?? [],
    preparada.documentosExigidos?.exigencias ?? [],
    (exigencia) => exigencia.chave,
  ).filter(pertence);
  const regras = regrasNovas(base, preparada, new Set(exigencias.map((item) => item.chave)));
  return { exigencias, regras };
}

export function incorporarPartes(
  base: Documento,
  preparada: Documento,
): { documento: Documento; incorporado: string[] } {
  const { fases, etapas, pertence } = locaisNovos(base, preparada);
  const formularios = formulariosNovos(base, preparada, pertence);
  const { exigencias, regras } = documentosNovos(base, preparada, pertence);
  const motivos = (preparada.motivosDeDecisao ?? []).filter(pertence);
  const inclusoes = { fases, etapas, formularios, exigencias, regras, motivos };
  return { documento: montarDocumento(base, inclusoes), incorporado: nomesDasInclusoes(inclusoes) };
}

interface Inclusoes {
  fases: NonNullable<NonNullable<Documento['cronograma']>['fases']>;
  etapas: NonNullable<Documento['etapas']>;
  formularios: NonNullable<Documento['formularios']>;
  exigencias: NonNullable<NonNullable<Documento['documentosExigidos']>['exigencias']>;
  regras: NonNullable<NonNullable<Documento['documentosExigidos']>['regrasDeComprovacao']>;
  motivos: NonNullable<Documento['motivosDeDecisao']>;
}

function montarDocumento(base: Documento, inclusoes: Inclusoes): Documento {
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
