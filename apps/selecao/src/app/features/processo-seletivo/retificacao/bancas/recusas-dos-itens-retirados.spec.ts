import { describe, expect, it } from 'vitest';
import { recusasDoProblema } from '@uniplus/shared-core/http';
import {
  recusasDosItensDeConferencia,
  recusasDosItensRetirados,
} from './recusas-dos-itens-de-conferencia';

describe('recusas de itens retirados', () => {
  it('encaminha três recusas ao resumo em ordem quando o item saiu', () => {
    const documento = {
      etapas: [
        { chave: 'etapa', bancas: [{ chave: 'banca', itensDeConferencia: [{ chave: 'item' }] }] },
      ],
    };
    const resposta = recusasDoProblema({
      code: 'falha',
      title: 'Falha',
      status: 422,
      type: 'about:blank',
      traceId: '',
      errors: ['Primeira', 'Segunda', 'Terceira'].map((message) => ({
        field: '/etapas/0/bancas/0/itensDeConferencia/0/modalidadesDaConvocacao',
        code: 'banca.modalidade_do_item_fora_da_competencia',
        message,
      })),
    });
    const recusas = recusasDosItensDeConferencia(resposta.deCampo, documento, 'Falha');
    const atual = {
      etapas: [
        {
          chave: 'etapa',
          bancas: [{ chave: 'banca', tipoBancaCodigo: 'TIPO', itensDeConferencia: [] }],
        },
      ],
    };
    expect(recusasDosItensRetirados(recusas, atual).map((recusa) => recusa.mensagem)).toEqual([
      'Primeira',
      'Segunda',
      'Terceira',
    ]);
  });
});
