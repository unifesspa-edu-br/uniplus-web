import { describe, expect, it } from 'vitest';
import { mesmoConteudo } from './mesmo-conteudo';

describe('mesmoConteudo', () => {
  it.each([
    ['campo vazio ausente', { a: 1 }, { a: 1, b: null, c: [], d: {} }],
    ['valor padrão ausente', { a: 1, confirmar: false }, { a: 1 }],
    ['campos em outra ordem', { a: 1, b: 2 }, { b: 2, a: 1 }],
    [
      'itens que a API ordena',
      { itens: [{ codigo: 'I1' }, { codigo: 'I2' }] },
      { itens: [{ codigo: 'I2' }, { codigo: 'I1' }] },
    ],
    ['valores em outra ordem', { valor: ['X', 'Y'] }, { valor: ['Y', 'X'] }],
    [
      'condições em outra ordem',
      { condicoes: [[{ dado: 'A' }, { dado: 'B' }], [{ dado: 'C' }]] },
      { condicoes: [[{ dado: 'C' }], [{ dado: 'B' }, { dado: 'A' }]] },
    ],
  ])('considera igual: %s', (_, publicado, doArquivo) => {
    expect(mesmoConteudo(publicado, doArquivo, 'formularios')).toBe(true);
  });

  it.each([
    ['texto', { titulo: 'A' }, { titulo: 'B' }],
    ['verdadeiro que deixa de existir', { obrigatorio: true }, {}],
    ['valor a mais', { valor: ['X'] }, { valor: ['X', 'Y'] }],
    [
      'ordem da lista em que a posição tem efeito',
      { paginas: [{ codigo: 'P1' }, { codigo: 'P2' }] },
      { paginas: [{ codigo: 'P2' }, { codigo: 'P1' }] },
    ],
  ])('considera diferente: %s', (_, publicado, doArquivo) => {
    expect(mesmoConteudo(publicado, doArquivo, 'formularios')).toBe(false);
  });

  it('olha a ordem dos itens em todos os níveis da regra de comprovação', () => {
    const regra = (...itens: string[]) => ({
      itens: [{ itens: itens.map((exigenciaChave) => ({ exigenciaChave })) }],
    });
    const caminho = 'documentosExigidos.regrasDeComprovacao';

    expect(mesmoConteudo(regra('a', 'b'), regra('a', 'b'), caminho)).toBe(true);
    expect(mesmoConteudo(regra('a', 'b'), regra('b', 'a'), caminho)).toBe(false);
  });
});
