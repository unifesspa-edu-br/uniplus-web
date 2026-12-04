import { describe, expect, it } from 'vitest';

import { versoesDiferentes } from './comparacao-de-versoes-do-processo';

describe('versoesDiferentes', () => {
  it('ignora a ordem em que as chaves foram escritas', () => {
    expect(versoesDiferentes({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(false);
  });

  it('trata chave com undefined como chave ausente', () => {
    expect(versoesDiferentes({ a: 1, b: undefined }, { a: 1 })).toBe(false);
    expect(versoesDiferentes({ a: 1 }, { a: 1, b: undefined })).toBe(false);
  });

  it('há diferença entre null e campo ausente', () => {
    expect(versoesDiferentes({ a: 1, b: null }, { a: 1 })).toBe(true);
    expect(versoesDiferentes({ a: 1 }, { a: 1, b: null })).toBe(true);
  });

  it('há diferença entre valores e chaves distintas', () => {
    expect(versoesDiferentes({ a: 1 }, { a: 2 })).toBe(true);
    expect(versoesDiferentes({ a: 1 }, { b: 1 })).toBe(true);
    expect(versoesDiferentes({ a: '1' }, { a: 1 })).toBe(true);
  });

  it('há diferença quando a ordem ou o tamanho da lista muda', () => {
    expect(versoesDiferentes([1, 2, 3], [1, 2, 3])).toBe(false);
    expect(versoesDiferentes([1, 2, 3], [3, 2, 1])).toBe(true);
    expect(versoesDiferentes([1, 2], [1, 2, 3])).toBe(true);
  });

  it('há diferença entre posição vazia e valor na lista', () => {
    expect(versoesDiferentes(new Array(1), [1])).toBe(true);
    expect(versoesDiferentes([1], new Array(1))).toBe(true);
  });

  it('há diferença entre lista e objeto', () => {
    expect(versoesDiferentes([], {})).toBe(true);
    expect(versoesDiferentes({}, [])).toBe(true);
  });

  it('compara em profundidade, com chaves em outra ordem em cada nível', () => {
    const um = { a: { x: [{ p: 1, q: 2 }], y: null }, b: 'z' };
    const outro = { b: 'z', a: { y: null, x: [{ q: 2, p: 1 }] } };
    expect(versoesDiferentes(um, outro)).toBe(false);
    expect(versoesDiferentes(um, { ...outro, a: { y: null, x: [{ q: 2, p: 9 }] } })).toBe(true);
  });

  it('encerra cedo em referências iguais, sem descer no conteúdo', () => {
    const interno = {};
    Object.defineProperty(interno, 'armadilha', {
      enumerable: true,
      get: () => {
        throw new Error('não deveria ler');
      },
    });
    expect(versoesDiferentes({ interno }, { interno })).toBe(false);
  });

  it('compara valores simples e vazios', () => {
    expect(versoesDiferentes(null, null)).toBe(false);
    expect(versoesDiferentes(undefined, undefined)).toBe(false);
    expect(versoesDiferentes(null, undefined)).toBe(true);
    expect(versoesDiferentes('a', 'a')).toBe(false);
  });
});
