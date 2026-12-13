import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';

type Documento = DocumentoDaConfiguracao;
type Referencias = Readonly<Record<string, ReadonlySet<string>>>;

function conjuntos(documento: Documento): Referencias {
  return {
    faseChave: new Set((documento.cronograma?.fases ?? []).map((fase) => fase.chave)),
    etapaChave: new Set((documento.etapas ?? []).map((etapa) => etapa.chave)),
    formularioCodigo: new Set((documento.formularios ?? []).map((formulario) => formulario.codigo)),
    exigenciaChave: new Set(
      (documento.documentosExigidos?.exigencias ?? []).map((item) => item.chave),
    ),
  };
}

function contarReferencias(valor: unknown, referencias: Referencias): number {
  if (Array.isArray(valor))
    return valor.reduce((total, item) => total + contarReferencias(item, referencias), 0);
  if (valor === null || typeof valor !== 'object') return 0;
  return Object.entries(valor).reduce((total, [nome, filho]) => {
    const conjunto = referencias[nome];
    if (conjunto && typeof filho === 'string') return total + Number(!conjunto.has(filho));
    return total + contarReferencias(filho, referencias);
  }, 0);
}

function somenteNovos<T>(
  base: readonly T[],
  preparada: readonly T[],
  chave: (item: T) => string,
): T[] {
  const existentes = new Set(base.map(chave));
  return preparada.filter((item) => !existentes.has(chave(item)));
}

function locaisNovos(base: Documento, preparada: Documento) {
  return [
    ...somenteNovos(
      base.cronograma?.fases ?? [],
      preparada.cronograma?.fases ?? [],
      (item) => item.chave,
    ),
  ];
}

function documentosNovos(base: Documento, preparada: Documento) {
  return [
    ...somenteNovos(base.formularios ?? [], preparada.formularios ?? [], (item) => item.codigo),
    ...somenteNovos(
      base.documentosExigidos?.exigencias ?? [],
      preparada.documentosExigidos?.exigencias ?? [],
      (item) => item.chave,
    ),
  ];
}

function documentosAConferir(base: Documento, preparada: Documento, referencias: Referencias) {
  const locais = { faseChave: referencias['faseChave'], etapaChave: referencias['etapaChave'] };
  return documentosNovos(base, preparada).filter(
    (item) =>
      ('codigo' in item
        ? referencias['formularioCodigo'].has(item.codigo)
        : referencias['exigenciaChave'].has(item.chave)) || contarReferencias(item, locais) > 0,
  );
}

function motivosNovos(
  base: Documento,
  preparada: Documento,
  aceita: Documento,
  referencias: Referencias,
) {
  const incorporados = aceita.motivosDeDecisao?.slice(base.motivosDeDecisao?.length ?? 0) ?? [];
  const locais = { faseChave: referencias['faseChave'], etapaChave: referencias['etapaChave'] };
  const ausentes = (preparada.motivosDeDecisao ?? []).filter(
    (motivo) => !incorporados.includes(motivo) && contarReferencias(motivo, locais) > 0,
  );
  return [...incorporados, ...ausentes];
}

function regrasCandidatas(
  base: Documento,
  preparada: Documento,
  aceita: Documento,
  referencias: Referencias,
) {
  const anteriores = new Set((base.documentosExigidos?.exigencias ?? []).map((item) => item.chave));
  const temNovas = (aceita.documentosExigidos?.exigencias ?? []).some(
    (item) => !anteriores.has(item.chave),
  );
  return (preparada.documentosExigidos?.regrasDeComprovacao ?? []).filter(
    (regra) =>
      contarReferencias(regra, referencias) > 0 ||
      (temNovas && contarReferencias(regra, { ...referencias, exigenciaChave: anteriores }) > 0),
  );
}

function referenciasDosItens(
  base: Documento,
  preparada: Documento,
  referencias: Referencias,
): number {
  const existentes = new Set((base.etapas ?? []).map((etapa) => etapa.chave));
  return (preparada.etapas ?? [])
    .filter((etapa) => !existentes.has(etapa.chave))
    .reduce((total, etapa) => {
      const itens = new Set((etapa.itensDeAvaliacao ?? []).map((item) => item.chave));
      return total + contarReferencias(etapa, { ...referencias, itemDeAvaliacaoChave: itens });
    }, 0);
}

export function referenciasNaoResolvidas(
  base: Documento,
  preparada: Documento,
  aceita: Documento,
): number {
  const referencias = conjuntos(aceita);
  const partes = [
    ...locaisNovos(base, preparada),
    ...documentosAConferir(base, preparada, referencias),
  ];
  const regras = regrasCandidatas(base, preparada, aceita, referencias);
  return (
    contarReferencias(
      [...partes, ...regras, ...motivosNovos(base, preparada, aceita, referencias)],
      referencias,
    ) + referenciasDosItens(base, preparada, referencias)
  );
}
