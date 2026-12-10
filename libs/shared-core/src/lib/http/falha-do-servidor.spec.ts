import { describe, expect, it } from 'vitest';
import { ehFalhaDoServidor } from './problem-i18n.service';

describe('ehFalhaDoServidor', () => {
  it.each([
    [499, false],
    [500, true],
    [503, true],
  ])('status %i', (status, esperado) => {
    expect(ehFalhaDoServidor(status)).toBe(esperado);
  });
});
