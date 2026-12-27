import { describe, expect, it } from 'vitest';
import { instanteEmBelem } from './instante-em-belem';

describe('instanteEmBelem', () => {
  it('mostra a data e a hora de Belém na mudança de dia em UTC', () => {
    expect(instanteEmBelem('2027-01-29T02:30:00Z')).toBe('28/01/2027, 23:30, horário de Belém');
  });
});
