import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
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
  it('lê somente o valor da primeira razão ativa durante a consulta', () => {
    const inativa = vi.fn(() => 'inativa');
    const ativa = vi.fn(() => 'ativa');
    const posterior = vi.fn(() => 'posterior');
    const lista = [
      { ativa: () => false, valor: inativa },
      { ativa: () => true, valor: ativa },
      { ativa: () => true, valor: posterior },
    ];
    expect(ativa).not.toHaveBeenCalled();
    expect(primeiroMotivoAtivo(lista)).toBe('ativa');
    expect(ativa).toHaveBeenCalledOnce();
    expect(inativa).not.toHaveBeenCalled();
    expect(posterior).not.toHaveBeenCalled();
  });

  it('lê o valor atualizado depois da criação da lista', () => {
    const valor = signal('primeiro');
    const lista = [{ ativa: () => true, valor }];
    valor.set('segundo');
    expect(primeiroMotivoAtivo(lista)).toBe('segundo');
  });

  it('mantém valores fixos', () => {
    expect(primeiroMotivoAtivo([{ ativa: () => true, valor: 'fixo' }])).toBe('fixo');
  });
});
