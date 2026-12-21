import { describe, expect, it } from 'vitest';
import { NOME_DO_CAMPO_DA_ETAPA, nomeDaEtapa } from './nome-do-campo-da-etapa';

describe('nomes dos campos da etapa', () => {
  it.each(Object.entries(NOME_DO_CAMPO_DA_ETAPA))('tem texto para %s', (_campo, nome) => {
    expect(nome.trim()).not.toBe('');
  });
  it.each([
    [0, 'etapa 1'],
    [2, 'etapa 3'],
  ] as const)('numera a etapa sem nome na posição %i', (posicao, nome) => {
    expect(nomeDaEtapa('', posicao)).toBe(nome);
    expect(nomeDaEtapa('Prova', posicao)).toBe('Prova');
  });
});
