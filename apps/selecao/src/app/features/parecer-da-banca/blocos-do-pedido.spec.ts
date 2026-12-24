import { describe, expect, it } from 'vitest';
import { blocosDoPedido } from './blocos-do-pedido';

describe('blocos do pedido em conjunto', () => {
  it.each([0, 1, 1000, 1001, 2400])(
    'divide %i identificadores preservando a ordem',
    (quantidade) => {
      const ids = Array.from({ length: quantidade }, (_, i) => `id-${i}`);
      const blocos = blocosDoPedido(ids);
      expect(blocos.flat()).toEqual(ids);
      expect(blocos.every((bloco) => bloco.length <= 1000)).toBe(true);
      expect(blocos.length).toBe(Math.ceil(quantidade / 1000));
    },
  );
  it('respeita limite personalizado e rejeita limite inválido', () => {
    expect(blocosDoPedido(['a', 'b', 'c'], 2)).toEqual([['a', 'b'], ['c']]);
    expect(() => blocosDoPedido(['a'], 0)).toThrow(RangeError);
  });
  it('limita pedidos ao máximo permitido mesmo com limite maior', () => {
    const ids = Array.from({ length: 1001 }, (_, i) => `id-${i}`);
    const blocos = blocosDoPedido(ids, 1001);
    expect(blocos.map((bloco) => bloco.length)).toEqual([1000, 1]);
    expect(blocos.flat()).toEqual(ids);
  });
});
