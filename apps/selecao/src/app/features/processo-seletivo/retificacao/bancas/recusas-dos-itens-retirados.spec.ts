import { describe, expect, it } from 'vitest';
import { recusasDoProblema } from '@uniplus/shared-core/http';
import {
  recusasDosItensDeConferencia,
  recusasDosItensRetirados,
} from './recusas-dos-itens-de-conferencia';

function respostaComTresRecusas() {
  return recusasDoProblema({
    code: 'falha',
    title: 'Falha',
    status: 422,
    type: 'about:blank',
    traceId: '',
    errors: ['Primeira', 'Segunda', 'Terceira'].map((message) => ({
      field: '/etapas/0/bancas/0/itensDeConferencia/0/condicoes/0',
      code: 'processo_seletivo.dado_conhecido_em_fase_posterior',
      message,
    })),
  });
}

function documentoSemItem() {
  return {
    etapas: [
      {
        chave: 'etapa',
        bancas: [{ chave: 'banca', tipoBancaCodigo: 'TIPO', itensDeConferencia: [] }],
      },
    ],
  };
}

function documentoComItem() {
  return {
    etapas: [
      { chave: 'etapa', bancas: [{ chave: 'banca', itensDeConferencia: [{ chave: 'item' }] }] },
    ],
  };
}

describe('recusas de itens retirados', () => {
  it('encaminha três recusas ao resumo em ordem quando o item saiu', () => {
    const documento = documentoComItem();
    const resposta = respostaComTresRecusas();
    const recusas = recusasDosItensDeConferencia(resposta.deCampo, documento, 'Falha');
    const atual = documentoSemItem();
    expect(recusasDosItensRetirados(recusas, atual).map((recusa) => recusa.mensagem)).toEqual([
      'Primeira',
      'Segunda',
      'Terceira',
    ]);
  });
});
