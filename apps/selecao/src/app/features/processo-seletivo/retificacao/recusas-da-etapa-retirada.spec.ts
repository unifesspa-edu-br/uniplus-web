import { recusasDoProblema } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';
import { recusasDaEtapaRetirada } from './recusas-da-etapa-de-conferencia';

describe('recusas da etapa retirada', () => {
  it('mantém as três recusas na ordem recebida', () => {
    const enviada = { etapas: [{ chave: 'conferencia' }] };
    const resposta = prepararRecusas();
    expect(
      recusasDaEtapaRetirada(resposta.deCampo, enviada, { etapas: [] }).map(
        (recusa) => recusa.mensagem,
      ),
    ).toEqual(['Primeira', 'Segunda', 'Terceira']);
  });
});

function prepararRecusas() {
  return recusasDoProblema({
    code: 'falha',
    title: 'Falha',
    status: 422,
    type: 'about:blank',
    traceId: '',
    errors: ['Primeira', 'Segunda', 'Terceira'].map((message) => ({
      field: '/etapas/0',
      code: 'etapa_processo.conferencia_com_datas',
      message,
    })),
  });
}
