import { describe, expect, it } from 'vitest';
import { primeiroMotivoAtivo } from './primeiro-motivo-ativo';

describe('Primeiro motivo ativo', () => {
  const razoes = (primeira: boolean, segunda: boolean) => [
    { ativa: () => primeira, valor: 'primeiro' },
    { ativa: () => segunda, valor: 'segundo' },
  ];

  it('devolve nulo quando nenhuma razão está ativa', () => {
    expect(primeiroMotivoAtivo(razoes(false, false))).toBeNull();
  });

  it('devolve a razão ativa quando só uma está ativa', () => {
    expect(primeiroMotivoAtivo(razoes(false, true))).toBe('segundo');
  });

  it('vale a primeira na ordem declarada quando duas estão ativas', () => {
    expect(primeiroMotivoAtivo(razoes(true, true))).toBe('primeiro');
  });
});
