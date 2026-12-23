import { describe, expect, it } from 'vitest';
import { mesmoConteudo } from './mesmo-conteudo';

describe('mesmoConteudo', () => {
  it.each([
    ['campo vazio ausente', { a: 1 }, { a: 1, b: null, c: [], d: {} }],
    ['valor padrão ausente', { a: 1, confirmar: false }, { a: 1 }],
    ['campos em outra ordem', { a: 1, b: 2 }, { b: 2, a: 1 }],
    ['valores em outra ordem', { valor: ['X', 'Y'] }, { valor: ['Y', 'X'] }],
    [
      'condições em outra ordem',
      { condicoes: [[{ dado: 'A' }, { dado: 'B' }], [{ dado: 'C' }]] },
      { condicoes: [[{ dado: 'C' }], [{ dado: 'B' }, { dado: 'A' }]] },
    ],
  ])('considera igual: %s', (_, publicado, doArquivo) => {
    expect(mesmoConteudo(publicado, doArquivo)).toBe(true);
  });

  it.each([
    ['texto', { titulo: 'A' }, { titulo: 'B' }],
    ['verdadeiro que deixa de existir', { obrigatorio: true }, {}],
    ['valor a mais', { valor: ['X'] }, { valor: ['X', 'Y'] }],
    [
      'ordem dos itens com código',
      { paginas: [{ codigo: 'P1' }, { codigo: 'P2' }] },
      { paginas: [{ codigo: 'P2' }, { codigo: 'P1' }] },
    ],
  ])('considera diferente: %s', (_, publicado, doArquivo) => {
    expect(mesmoConteudo(publicado, doArquivo)).toBe(false);
  });
});
