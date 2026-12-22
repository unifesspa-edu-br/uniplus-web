import type { CriterioDesempateDto, ReferenciaRegraDto } from '@uniplus/shared-data/selecao';
import type { JsonDaApi } from '@uniplus/shared-e2e';

const CODIGOS_COM_VERSAO_V1 = [
  'PRECISAO_TRUNCAR',
  'ALOCACAO_PRIMEIRA_OPCAO_PRIORITARIA',
  'RECURSO_PRAZO_CONTADO_DA_PUBLICACAO_DO_ATO',
];

/** A versão da regra no catálogo real para arredondamento, alocação e prazo de recurso é `v1`. */
export function versaoDaRegra(codigo: string): string {
  return CODIGOS_COM_VERSAO_V1.includes(codigo) ? 'v1' : '1.0';
}

/** A referência congelada de uma regra do catálogo, como o detalhe do processo a devolve. */
export function referencia(
  codigo: string,
  versao = versaoDaRegra(codigo),
): JsonDaApi<ReferenciaRegraDto> {
  return { codigo, versao, hash: `hash-${codigo}` };
}

/** Os parâmetros de um critério de desempate que não pede nenhum valor, como a maior idade. */
export const PARAMETROS_DO_DESEMPATE_SEM_VALOR: JsonDaApi<CriterioDesempateDto['parametros']> = {
  etapaRef: null,
  idadeMinima: null,
  dado: null,
  operador: null,
  valor: null,
  areas: null,
};
