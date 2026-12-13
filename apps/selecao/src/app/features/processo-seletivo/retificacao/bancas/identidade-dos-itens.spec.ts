import { describe, expect, it } from 'vitest';
import { recusasDoProblema } from '@uniplus/shared-core/http';
import {
  identidadeDoItem,
  recusasDosItensDeConferencia,
  recusasDosItensRetirados,
} from './recusas-dos-itens-de-conferencia';

const banca = (chave: string, presente = true) => ({
  chave,
  tipoBancaCodigo: 'TIPO',
  itensDeConferencia: presente ? [{ chave: 'item', texto: 'Documento' }] : [],
});
const documento = (primeiroPresente = true) => ({
  etapas: [{ chave: 'etapa', bancas: [banca('primeira', primeiroPresente), banca('segunda')] }],
});

const resposta = recusasDoProblema({
  code: 'falha',
  title: 'Falha',
  status: 422,
  type: 'about:blank',
  traceId: '',
  errors: [
    {
      field: '/etapas/0/bancas/0/itensDeConferencia/0/texto',
      code: 'falha',
      message: 'Recusa',
    },
  ],
});

describe('identidade dos itens de conferência', () => {
  it('atribui a recusa apenas à banca indicada', () => {
    const recusas = recusasDosItensDeConferencia(resposta.deCampo, documento(), 'Falha');
    expect(recusas.get(identidadeDoItem('primeira', 'item'))).toHaveLength(1);
    expect(recusas.get(identidadeDoItem('segunda', 'item'))).toBeUndefined();
  });
  it('mantém no resumo a recusa do item retirado de uma banca', () => {
    const recusas = recusasDosItensDeConferencia(resposta.deCampo, documento(), 'Falha');
    expect(
      recusasDosItensRetirados(recusas, documento(false)).map((item) => item.mensagem),
    ).toEqual(['Recusa']);
  });
});
