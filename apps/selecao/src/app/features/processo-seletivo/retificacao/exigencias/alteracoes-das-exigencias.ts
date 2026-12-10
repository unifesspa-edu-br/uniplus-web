import type {
  DocumentoDaConfiguracaoExigencia,
  DocumentoDaConfiguracaoRegraDeComprovacao,
} from '@uniplus/shared-data/selecao';

import type { ExigenciasDoRascunho } from '../../wizard/modelos/exigencias.models';

export interface ExigenciasNoDocumento {
  readonly exigencias: readonly DocumentoDaConfiguracaoExigencia[];
  readonly regras: readonly DocumentoDaConfiguracaoRegraDeComprovacao[];
}

export interface NovasExigencias extends ExigenciasNoDocumento {
  readonly rascunho: ExigenciasDoRascunho;
  readonly chavePorIdentificador: ReadonlyMap<string, string>;
}

export interface AlteracoesDasExigencias {
  readonly retiradas: readonly string[];
  readonly restauracoes: readonly ExigenciasNoDocumento[];
  readonly novas: NovasExigencias;
}

export const ALTERACOES_DAS_EXIGENCIAS_VAZIAS: AlteracoesDasExigencias = {
  retiradas: [],
  restauracoes: [],
  novas: {
    rascunho: { regrasDeComprovacao: [], emTodasAsFases: [] },
    exigencias: [],
    regras: [],
    chavePorIdentificador: new Map(),
  },
};

export function retirarExigencia(
  alteracoes: AlteracoesDasExigencias,
  chave: string,
): AlteracoesDasExigencias {
  if (alteracoes.retiradas.includes(chave)) return alteracoes;
  return { ...alteracoes, retiradas: [...alteracoes.retiradas, chave] };
}

export function desfazerRetirada(
  alteracoes: AlteracoesDasExigencias,
  chave: string,
): AlteracoesDasExigencias {
  if (!alteracoes.retiradas.includes(chave)) return alteracoes;
  return { ...alteracoes, retiradas: alteracoes.retiradas.filter((atual) => atual !== chave) };
}

export function restaurarExigencias(
  alteracoes: AlteracoesDasExigencias,
  restauracao: ExigenciasNoDocumento,
): AlteracoesDasExigencias {
  if (alteracoes.restauracoes.some((atual) => mesmaRestauracao(atual, restauracao)))
    return alteracoes;
  return { ...alteracoes, restauracoes: [...alteracoes.restauracoes, restauracao] };
}

export function desfazerRestauracao(
  alteracoes: AlteracoesDasExigencias,
  restauracao: ExigenciasNoDocumento,
): AlteracoesDasExigencias {
  if (!alteracoes.restauracoes.some((atual) => mesmaRestauracao(atual, restauracao)))
    return alteracoes;
  return {
    ...alteracoes,
    restauracoes: alteracoes.restauracoes.filter((atual) => !mesmaRestauracao(atual, restauracao)),
  };
}

export function substituirNovasExigencias(
  alteracoes: AlteracoesDasExigencias,
  novas: NovasExigencias,
): AlteracoesDasExigencias {
  return alteracoes.novas === novas ? alteracoes : { ...alteracoes, novas };
}

export function mesmaRestauracao(
  primeira: ExigenciasNoDocumento,
  segunda: ExigenciasNoDocumento,
): boolean {
  const chaves = new Set(primeira.exigencias.map((exigencia) => exigencia.chave));
  return (
    chaves.size === segunda.exigencias.length &&
    segunda.exigencias.every((exigencia) => chaves.has(exigencia.chave))
  );
}
