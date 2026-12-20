import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { primeiroMotivoAtivo } from './primeiro-motivo-ativo';
import { razaoDaEdicaoParada } from './razao-da-edicao-parada';

describe('Razão da edição parada', () => {
  it('fica inativa quando a edição não está parada', () => {
    const razao = razaoDaEdicaoParada(signal(false), signal('motivo'));

    expect(razao.ativa()).toBe(false);
  });

  it('fica ativa e acompanha mudanças posteriores no motivo', () => {
    const motivo = signal<string | null>('primeiro');
    const razao = razaoDaEdicaoParada(signal(true), motivo);

    expect(razao.ativa()).toBe(true);
    expect(primeiroMotivoAtivo([razao])).toBe('primeiro');
    motivo.set('segundo');
    expect(primeiroMotivoAtivo([razao])).toBe('segundo');
  });

  it('fica ativa mesmo quando o motivo é nulo', () => {
    const razao = razaoDaEdicaoParada(signal(true), signal<string | null>(null));

    expect(razao.ativa()).toBe(true);
    expect(primeiroMotivoAtivo([razao])).toBeNull();
  });

  it('prioriza o motivo da página sobre uma razão posterior ativa', () => {
    const razao = razaoDaEdicaoParada(signal(true), signal('página'));
    const posterior = { ativa: () => true, valor: 'posterior' };

    expect(primeiroMotivoAtivo([razao, posterior])).toBe('página');
  });
});
