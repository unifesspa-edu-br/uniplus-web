import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from './motivo-atual-da-edicao-do-processo';
import { paradaDaEdicaoDoPasso } from './parada-da-edicao-do-passo';

describe('parada da edição do passo', () => {
  const motivo = signal<string | null>('aviso');
  let store: ProcessoSeletivoStore;
  beforeEach(() => {
    motivo.set('aviso');
    TestBed.configureTestingModule({
      providers: [
        ProcessoSeletivoStore,
        { provide: MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, useValue: motivo },
      ],
    });
    store = TestBed.inject(ProcessoSeletivoStore);
  });
  it('não indica motivo quando aceita edição', () => {
    const resultado = TestBed.runInInjectionContext(paradaDaEdicaoDoPasso);
    expect(resultado.parada()).toBe(false);
    expect(resultado.idDoMotivo()).toBeNull();
  });
  it('lê o motivo atual enquanto a edição está parada', () => {
    store.salvando.set(true);
    const resultado = TestBed.runInInjectionContext(paradaDaEdicaoDoPasso);
    expect(resultado.parada()).toBe(true);
    expect(resultado.idDoMotivo()).toBe('aviso');
    motivo.set('outro');
    expect(resultado.idDoMotivo()).toBe('outro');
  });
  it('não indica motivo em consulta', () => {
    store.publicacaoNaoConfirmada.set(true);
    const resultado = TestBed.runInInjectionContext(paradaDaEdicaoDoPasso);
    expect(resultado.parada()).toBe(true);
    expect(resultado.idDoMotivo()).toBeNull();
  });
  it('não aponta aviso de identificadores pendentes quando aceita edição', () => {
    motivo.set('identificadores-pendentes');
    const resultado = TestBed.runInInjectionContext(paradaDaEdicaoDoPasso);
    expect(resultado.idDoMotivo()).toBeNull();
  });
  it('não indica motivo quando a edição do processo não informa motivo', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [ProcessoSeletivoStore] });
    TestBed.inject(ProcessoSeletivoStore).salvando.set(true);
    const resultado = TestBed.runInInjectionContext(paradaDaEdicaoDoPasso);
    expect(resultado.idDoMotivo()).toBeNull();
  });
});
