import { describe, expect, it } from 'vitest';

import { codigoEscolhido, valorExigido } from './valor-exigido';

describe('valorExigido', () => {
  it('devolve o valor preenchido, inclusive o zero', () => {
    expect(valorExigido(0, 'o prazo')).toBe(0);
    expect(valorExigido('A', 'a letra')).toBe('A');
  });

  it('interrompe a montagem do pedido sem o valor, dizendo o que falta', () => {
    expect(() => valorExigido(null, 'o prazo do recurso')).toThrow(
      'O pedido só é montado depois de preencher o prazo do recurso.',
    );
  });
});

describe('codigoEscolhido', () => {
  it('devolve o código escolhido', () => {
    expect(codigoEscolhido<'HORAS' | 'DIAS'>('HORAS', 'a unidade')).toBe('HORAS');
  });

  it('interrompe a montagem do pedido enquanto a pessoa não escolheu', () => {
    expect(() => codigoEscolhido('', 'a unidade do prazo')).toThrow(
      'O pedido só é montado depois de preencher a unidade do prazo.',
    );
  });
});
