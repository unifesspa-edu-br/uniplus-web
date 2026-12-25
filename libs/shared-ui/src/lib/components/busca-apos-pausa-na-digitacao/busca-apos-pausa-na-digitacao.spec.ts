import { effect, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ligarRelogioControlado, passarOTempo } from '@uniplus/shared-testing';
import { ESPERA_DA_DIGITACAO_MS } from '../valor-de-municipio/valor-de-municipio';
import { vi } from 'vitest';
import { buscaAposPausaNaDigitacao } from './busca-apos-pausa-na-digitacao';

describe('buscaAposPausaNaDigitacao', () => {
  beforeEach(() => ligarRelogioControlado());
  afterEach(() => vi.useRealTimers());

  it('apara os espaços do termo aplicado', async () => {
    const termo = signal('  História  ');
    const busca = TestBed.runInInjectionContext(() => buscaAposPausaNaDigitacao(termo));

    await passarOTempo(ESPERA_DA_DIGITACAO_MS);

    expect(busca()).toBe('História');
  });

  it('aplica apenas depois de uma pausa na digitação', async () => {
    const termo = signal('');
    const busca = TestBed.runInInjectionContext(() => buscaAposPausaNaDigitacao(termo));
    termo.set('Hist');
    await passarOTempo(ESPERA_DA_DIGITACAO_MS - 1);
    termo.set('História');
    await passarOTempo(ESPERA_DA_DIGITACAO_MS - 1);
    expect(busca()).toBe('');

    await passarOTempo(1);

    expect(busca()).toBe('História');
  });

  it('não repete o valor aplicado quando só mudam os espaços', async () => {
    const termo = signal('História');
    const registrar = vi.fn();
    TestBed.runInInjectionContext(() => {
      const busca = buscaAposPausaNaDigitacao(termo);
      effect(() => registrar(busca()));
    });
    await passarOTempo(ESPERA_DA_DIGITACAO_MS);
    termo.set('  História  ');
    await passarOTempo(ESPERA_DA_DIGITACAO_MS);

    expect(registrar.mock.calls).toEqual([[''], ['História']]);
  });
});
