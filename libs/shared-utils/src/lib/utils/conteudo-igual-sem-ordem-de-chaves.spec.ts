import { describe, expect, it } from 'vitest';
import { conteudoIgualSemOrdemDeChaves } from './conteudo-igual-sem-ordem-de-chaves';

describe('conteudoIgualSemOrdemDeChaves', () => {
  it('ignora a ordem das chaves na raiz', () => {
    expect(conteudoIgualSemOrdemDeChaves({ b: 2, a: 1 }, { a: 1, b: 2 })).toBe(true);
  });

  it('ignora a ordem das chaves em um objeto dentro de uma lista', () => {
    expect(conteudoIgualSemOrdemDeChaves([{ b: 2, a: 1 }], [{ a: 1, b: 2 }])).toBe(true);
  });

  it('considera a ordem dos itens de uma lista', () => {
    expect(conteudoIgualSemOrdemDeChaves([1, 2], [2, 1])).toBe(false);
  });

  it('distingue null de undefined', () => {
    expect(conteudoIgualSemOrdemDeChaves(null, undefined)).toBe(false);
  });

  it('ignora uma propriedade com valor undefined', () => {
    expect(conteudoIgualSemOrdemDeChaves({ a: undefined }, {})).toBe(true);
  });

  it('distingue datas diferentes dentro de um objeto', () => {
    const primeira = { quando: new Date('2020-01-01') };
    const segunda = { quando: new Date('2021-01-01') };
    expect(conteudoIgualSemOrdemDeChaves(primeira, segunda)).toBe(false);
    expect(conteudoIgualSemOrdemDeChaves(primeira, { quando: new Date('2020-01-01') })).toBe(true);
  });

  it.each([
    [1, 1, true],
    [1, 2, false],
    ['um', 'um', true],
    [true, false, false],
  ])('compara os valores primitivos %s e %s', (primeiro, segundo, esperado) => {
    expect(conteudoIgualSemOrdemDeChaves(primeiro, segundo)).toBe(esperado);
  });
});
