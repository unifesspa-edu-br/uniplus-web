import { expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { chavesRepetidas } from './chaves-repetidas';

function documento(partes: Partial<DocumentoDaConfiguracao> = {}): DocumentoDaConfiguracao {
  return { formato: 'uniplus.selecao.configuracao', versaoFormato: 1, ...partes };
}

it('encontra todas as repetições sem incluir seus valores', () => {
  const preparado = documento({
    etapas: [{ chave: 'primeira' }, { chave: 'primeira' }, { chave: 'primeira' }],
    formularios: [{ codigo: 'CADASTRO' }, { codigo: 'CADASTRO' }],
  });
  expect(chavesRepetidas(preparado)).toEqual([
    { parte: 'etapa', posicao: 1 },
    { parte: 'etapa', posicao: 2 },
    { parte: 'formulário', posicao: 1 },
  ]);
});

it('confere itens e níveis apenas dentro da etapa que os contém', () => {
  const preparado = documento({
    etapas: [
      { chave: 'primeira', itensDeAvaliacao: [{ chave: 'item' }, { chave: 'item' }] },
      { chave: 'segunda', itensDeAvaliacao: [{ chave: 'item' }] },
    ],
  });
  expect(chavesRepetidas(preparado)).toEqual([
    { parte: 'item de avaliação', posicao: 1, posicaoDaEtapa: 0 },
  ]);
});

it('não altera o documento lido', () => {
  const preparado = documento({ etapas: [{ chave: 'primeira' }, { chave: 'primeira' }] });
  const anterior = structuredClone(preparado);
  chavesRepetidas(preparado);
  expect(preparado).toEqual(anterior);
});
