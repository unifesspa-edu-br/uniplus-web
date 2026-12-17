import type { CriterioDesempateDto, ReferenciaRegraDto } from '@uniplus/shared-data/selecao';
import type { JsonDaApi } from '@uniplus/shared-e2e';

const CODIGOS_COM_VERSAO_V1 = ['PRECISAO_TRUNCAR', 'ALOCACAO_PRIMEIRA_OPCAO_PRIORITARIA'];

/** A versão da regra no catálogo real: as de arredondamento e de ordem de alocação são `v1`. */
export function versaoDaRegra(codigo: string): string {
  return CODIGOS_COM_VERSAO_V1.includes(codigo) ? 'v1' : '1.0';
}

/** A referência congelada de uma regra do catálogo, como o detalhe do processo a devolve. */
export function referencia(codigo: string): JsonDaApi<ReferenciaRegraDto> {
  return { codigo, versao: versaoDaRegra(codigo), hash: `hash-${codigo}` };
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
