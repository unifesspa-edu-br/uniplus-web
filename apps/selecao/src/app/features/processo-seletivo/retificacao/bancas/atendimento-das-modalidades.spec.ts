import { describe, expect, it } from 'vitest';
import { atendimentoDasModalidades } from './atendimento-das-modalidades';

describe('Atendimento das modalidades', () => {
  it.each([
    [undefined, 'todas'],
    [null, 'todas'],
    [[], 'nenhuma'],
    [['A'], 'algumas'],
    [['A', 'B'], 'algumas'],
  ] as const)('interpreta %s como %s', (declaradas, atendimento) => {
    expect(atendimentoDasModalidades(declaradas)).toBe(atendimento);
  });
});
