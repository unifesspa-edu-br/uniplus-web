import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from './motivo-atual-da-edicao-do-processo';
import { motivoDoCadastroInicialCongelado } from './motivo-do-cadastro-inicial';

describe('motivo do cadastro inicial', () => {
  let store: ProcessoSeletivoStore;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        ProcessoSeletivoStore,
        { provide: MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, useValue: signal('pagina') },
      ],
    });
    store = TestBed.inject(ProcessoSeletivoStore);
  });
  function motivo() {
    return TestBed.runInInjectionContext(() => motivoDoCadastroInicialCongelado('criado'))();
  }
  it('não informa motivo livre', () => expect(motivo()).toBeNull());
  it('informa o aviso do processo criado', () => {
    store.processoSeletivoId.set('id');
    expect(motivo()).toBe('criado');
  });
  it('informa o aviso da página quando a criação ficou sem resposta', () => {
    store.criacaoIndefinida.set(true);
    expect(motivo()).toBe('pagina');
  });
  it('informa o aviso da página durante a gravação', () => {
    store.salvando.set(true);
    expect(motivo()).toBe('pagina');
  });
  it('prioriza o processo criado sobre os outros motivos', () => {
    store.processoSeletivoId.set('id');
    store.criacaoIndefinida.set(true);
    store.salvando.set(true);
    expect(motivo()).toBe('criado');
  });
});
