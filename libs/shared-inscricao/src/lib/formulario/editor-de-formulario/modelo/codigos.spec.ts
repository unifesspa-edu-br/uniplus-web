import { describe, expect, it } from 'vitest';
import { recusaPorCalculadoEmUso } from './codigos';

describe('recusaPorCalculadoEmUso', () => {
  it.each([
    {
      acao: 'remover “Nascimento”',
      verbo: 'remover',
      origem: 'desse campo',
      esperado:
        'Não é possível remover “Nascimento”: a seção “Dados” usa “Idade”, que é calculado a partir desse campo. Antes de remover, altere a regra que usa esse dado (condição ou restrição).',
    },
    {
      acao: 'retirar “Nascimento” dos pressupostos',
      verbo: 'retirar',
      origem: 'desse dado',
      esperado:
        'Não é possível retirar “Nascimento” dos pressupostos: a seção “Dados” usa “Idade”, que é calculado a partir desse dado. Antes de retirar, altere a regra que usa esse dado (condição ou restrição).',
    },
  ])('compõe a recusa para $acao', ({ acao, verbo, origem, esperado }) => {
    expect(
      recusaPorCalculadoEmUso({ acao, verbo, quem: 'a seção “Dados”', calculado: 'Idade', origem }),
    ).toBe(esperado);
  });
});
