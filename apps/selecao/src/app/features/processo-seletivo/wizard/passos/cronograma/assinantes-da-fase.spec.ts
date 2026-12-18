import { describe, expect, it } from 'vitest';

import { assinantesQueViajam } from './assinantes-da-fase';

describe('assinantesQueViajam', () => {
  it.each([
    ['ausente', undefined],
    ['nulo', null],
    ['vazio', []],
  ])('a lista %s não leva o campo', (_caso, assinantes) => {
    expect(assinantesQueViajam(assinantes)).toStrictEqual({});
  });

  it('leva a lista lida na mesma ordem, em cópia', () => {
    const lida = ['conta-betina', 'conta-diogo'];

    const { assinantes } = assinantesQueViajam(lida);

    expect(assinantes).toStrictEqual(['conta-betina', 'conta-diogo']);
    expect(assinantes).not.toBe(lida);
  });
});
