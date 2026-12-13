import { describe, expect, it } from 'vitest';
import { recusasDoProblema } from '@uniplus/shared-core/http';
import { identidadeDoItem, recusasDosItensDeConferencia } from './recusas-dos-itens-de-conferencia';

const documento = {
  etapas: [
    {
      chave: 'etapa',
      bancas: [
        {
          chave: 'banca',
          itensDeConferencia: [
            { chave: 'primeiro', texto: 'Documento' },
            { chave: 'segundo', texto: 'Comprovante' },
          ],
        },
      ],
    },
  ],
};

function recusas(codigo: string) {
  return recusasDoProblema({
    code: 'falha',
    title: 'Falha',
    status: 422,
    type: 'about:blank',
    traceId: '',
    errors: ['Primeira', 'Segunda', 'Terceira'].map((message) => ({
      field: '/etapas/0/bancas/0/itensDeConferencia/0/modalidadesDaConvocacao/0',
      code: codigo,
      message,
    })),
  }).deCampo;
}

describe('recusas dos itens de conferência', () => {
  it.each([
    'banca.modalidade_do_item_fora_da_competencia',
    'banca.modalidade_da_convocacao_desconhecida',
    'banca.modalidade_da_convocacao_repetida',
  ])('associa três recusas de %s ao item enviado na ordem da resposta', (codigo) => {
    const porIdentidade = recusasDosItensDeConferencia(recusas(codigo), documento, 'Falha');
    const resultado = new Map([
      ['primeiro', porIdentidade.get(identidadeDoItem('banca', 'primeiro'))],
    ]);
    expect(resultado.get('primeiro')?.map((recusa) => recusa.mensagem)).toEqual([
      'Primeira',
      'Segunda',
      'Terceira',
    ]);
  });
});
