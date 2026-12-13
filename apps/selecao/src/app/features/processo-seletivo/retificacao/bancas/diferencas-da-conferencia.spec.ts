import { expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { diferencasDasBancas } from './diferencas-das-bancas';

it('identifica origens, vínculo, formulário e mudanças nos itens', () => {
  const base = {
    cronograma: { fases: [{ chave: 'fase', etapaDePreAnaliseChave: 'antiga' }] },
    etapas: [
      {
        chave: 'etapa',
        faseChave: 'fase',
        faseProdutoraChave: 'fase',
        bancas: [
          {
            chave: 'banca',
            itensDeConferencia: [
              { chave: 'um', texto: 'Documento' },
              { chave: 'dois', texto: 'Foto' },
              { chave: 'tres', texto: 'Antigo' },
            ],
          },
        ],
      },
    ],
    formularios: [{ codigo: 'FORM', faseChave: 'fase', etapaProdutoraChave: 'antiga' }],
  } as unknown as DocumentoDaConfiguracao;
  const atual = {
    ...base,
    cronograma: { fases: [{ ...base.cronograma?.fases?.[0], etapaDePreAnaliseChave: 'nova' }] },
    etapas: [
      {
        ...base.etapas?.[0],
        etapaProdutoraChave: 'nova',
        faseProdutoraChave: undefined,
        bancas: [
          {
            chave: 'banca',
            itensDeConferencia: [
              { chave: 'dois', texto: 'Foto nova', modalidadesDaConvocacao: ['A'] },
              { chave: 'um', texto: 'Documento' },
              { chave: 'quatro', texto: 'Novo' },
            ],
          },
        ],
      },
    ],
    formularios: [{ codigo: 'FORM', faseChave: 'fase', etapaProdutoraChave: 'nova' }],
  } as unknown as DocumentoDaConfiguracao;
  const estados = diferencasDasBancas(base, atual).map((item) => item.estado);
  expect(estados).toEqual(
    expect.arrayContaining([
      'origem',
      'vinculo',
      'formulario',
      'itemIncluido',
      'itemRetirado',
      'itemAlterado',
      'ordemDosItens',
    ]),
  );
});

it('identifica a reordenação das modalidades de um item', () => {
  const doc = (modalidades: string[]) =>
    ({
      cronograma: {
        fases: [
          {
            chave: 'fase',
            bancasRequeridas: [
              {
                chave: 'banca',
                itensDeConferencia: [
                  { chave: 'item', texto: 'Documento', modalidadesDaConvocacao: modalidades },
                ],
              },
            ],
          },
        ],
      },
    }) as unknown as DocumentoDaConfiguracao;
  expect(diferencasDasBancas(doc(['A', 'B']), doc(['B', 'A']))[0].descricao).toContain(
    'modalidades alteradas',
  );
});
