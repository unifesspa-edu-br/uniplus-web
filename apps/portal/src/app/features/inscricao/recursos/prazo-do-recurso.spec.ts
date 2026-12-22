import { describe, expect, it } from 'vitest';

import { fimDoPrazoPorExtenso } from './prazo-do-recurso';

describe('fimDoPrazoPorExtenso', () => {
  it.each([
    [
      'a meia-noite vira o último minuto do dia anterior',
      '2027-01-29T03:00:00Z',
      'até as 23h59 de 28/01/2027 (horário de Belém)',
    ],
    [
      'a meia-noite do dia 1º volta ao mês anterior',
      '2027-02-01T03:00:00Z',
      'até as 23h59 de 31/01/2027 (horário de Belém)',
    ],
    [
      'outra hora sai como é, no horário de Belém',
      '2027-01-28T21:00:00Z',
      'até as 18h00 de 28/01/2027 (horário de Belém)',
    ],
    [
      'a primeira hora do dia fica no singular',
      '2027-01-28T04:30:00Z',
      'até a 01h30 de 28/01/2027 (horário de Belém)',
    ],
    [
      'a meia-noite de Londres não é a de Belém',
      '2027-01-29T00:00:00Z',
      'até as 21h00 de 28/01/2027 (horário de Belém)',
    ],
  ])('%s', (_, encerraEm, esperado) => {
    expect(fimDoPrazoPorExtenso(encerraEm)).toBe(esperado);
  });
});
