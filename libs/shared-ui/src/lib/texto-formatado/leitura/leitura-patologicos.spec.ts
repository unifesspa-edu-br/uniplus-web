// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { lerTexto } from './ler-texto';

describe('leitura: patologicos', () => {
  it('retorna para entradas longas', () => {
    for (const caractere of ['[', '>', '*'])
      expect(lerTexto(caractere.repeat(20000))).toBeDefined();
  });
});
