import { describe, expect, it } from 'vitest';
import { citacoesDaRecusa } from './citacoes-do-dado';

describe('citações da recusa da definição', () => {
  it('a citação sem o código vai a "Outras citações"', () => {
    const grupos = citacoesDaRecusa([{ field: 'citacoes.modelos', message: 'Usado num modelo.' }]);

    expect(grupos).toEqual([
      {
        tipo: '',
        titulo: 'Outras citações',
        itens: [{ codigo: 'modelos', mensagem: 'Usado num modelo.' }],
      },
    ]);
  });

  it('a mesma citação repetida aparece uma vez', () => {
    const citacao = { field: 'citacoes.regrasPadrao.RENDA', message: 'Usado na regra.' };

    const grupos = citacoesDaRecusa([citacao, citacao]);

    expect(grupos.map((g) => g.itens)).toEqual([
      [{ codigo: 'RENDA', mensagem: 'Usado na regra.' }],
    ]);
  });

  it('o mesmo código com outra mensagem continua aparecendo', () => {
    const grupos = citacoesDaRecusa([
      { field: 'citacoes.modelos.M1', message: 'Usado na seção 1.' },
      { field: 'citacoes.modelos.M1', message: 'Usado na seção 2.' },
    ]);

    expect(grupos.map((g) => g.itens.map((i) => i.mensagem))).toEqual([
      ['Usado na seção 1.', 'Usado na seção 2.'],
    ]);
  });
});
