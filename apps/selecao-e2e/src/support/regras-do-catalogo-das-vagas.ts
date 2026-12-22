import { type Page } from '@playwright/test';
import {
  MODALIDADES_DA_MEDICINA,
  REGRAS_DE_AJUSTE_DA_MEDICINA,
  REGRAS_DE_DISTRIBUICAO_DA_MEDICINA,
} from '../fixtures/medicina/catalogos-da-medicina';
import { CORS_DE_LEITURA } from './processo-mockado';
import { responderRegrasDoCatalogo } from './responder';

export const ORDEM = MODALIDADES_DA_MEDICINA.map((modalidade) => modalidade.codigo);
export const QUADRO = ORDEM.map((modalidadeCodigo, indice) => ({
  modalidadeCodigo,
  destinos: indice === 0 ? [] : [ORDEM[0]],
}));
export const REGRA_OCUPACAO = 'OCUPACAO_MEDICINA';
export const REGRA_QUADRO = 'QUADRO_MEDICINA';
export const REGRA_MOMENTO = 'REMANEJAMENTO_NA_HORA';

function regraFechada(codigo: string, tipo: string) {
  return {
    codigo,
    versao: '1',
    tipo: { codigo: tipo, rotulo: '' },
    declaracaoDaRegra: {},
    invariantes: {},
    baseLegal: '',
    hash: '',
    modalidadesAdmitidas: ORDEM,
    ramoDaDistribuicao: null,
    ordemDeOcupacao: ORDEM,
    quadroDeRemanejamento: QUADRO,
  };
}

/** Cada regra do catálogo é lida pelo tipo; devolver a mesma lista a qualquer tipo mascararia um filtro quebrado. */
const REGRAS_POR_TIPO: Record<string, readonly unknown[]> = {
  REGRA_DISTRIBUICAO_VAGAS: REGRAS_DE_DISTRIBUICAO_DA_MEDICINA,
  REGRA_AJUSTE_DISTRIBUICAO_VAGAS: REGRAS_DE_AJUSTE_DA_MEDICINA,
  REGRA_OCUPACAO_VAGAS: [regraFechada(REGRA_OCUPACAO, 'REGRA_OCUPACAO_VAGAS')],
  REGRA_QUADRO_REMANEJAMENTO: [regraFechada(REGRA_QUADRO, 'REGRA_QUADRO_REMANEJAMENTO')],
  REGRA_MOMENTO_REMANEJAMENTO: [regraFechada(REGRA_MOMENTO, 'REGRA_MOMENTO_REMANEJAMENTO')],
};

export async function mockarRegrasDoCatalogoDasVagas(page: Page): Promise<void> {
  await responderRegrasDoCatalogo(page, REGRAS_POR_TIPO, CORS_DE_LEITURA);
}
