import { describe, expect, it } from 'vitest';
import { fimDoPrazoPorExtenso } from './prazo-do-recurso';

describe('fimDoPrazoPorExtenso', () => {
  it.each([
    ['2027-01-29T03:00:00Z', 'antes de 00h00 de 29/01/2027 (horário de Belém)'],
    ['2027-01-28T21:00:00Z', 'antes de 18h00 de 28/01/2027 (horário de Belém)'],
  ])('mostra o primeiro instante não aceito em Belém', (instante, esperado) => {
    expect(fimDoPrazoPorExtenso(instante)).toBe(esperado);
  });
});
