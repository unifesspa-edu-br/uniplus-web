import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from './motivo-atual-da-edicao-do-processo';
import {
  motivoDoCadastroInicialCongelado,
  motivoDosCamposDeclarados,
} from './motivo-do-cadastro-inicial';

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
  it('retira o motivo ao liberar a edição', () => {
    store.salvando.set(true);
    expect(motivo()).toBe('pagina');
    expect(motivoDeclarado()).toBe('pagina');
    store.salvando.set(false);
    expect(motivo()).toBeNull();
  });
  it('informa o aviso do processo criado', () => {
    store.processoSeletivoId.set('id');
    expect(motivo()).toBe('criado');
  });
  it('informa o aviso da página quando a criação ficou sem resposta', () => {
    store.criacaoIndefinida.set(true);
    expect(motivo()).toBe('pagina');
  });
  it('prioriza o processo criado sobre os outros motivos', () => {
    store.processoSeletivoId.set('id');
    store.criacaoIndefinida.set(true);
    store.salvando.set(true);
    expect(motivo()).toBe('criado');
  });
  function motivoDeclarado() {
    return TestBed.runInInjectionContext(() => motivoDosCamposDeclarados())();
  }
  it('não bloqueia campos declarados quando o processo foi criado', () => {
    store.salvando.set(true);
    expect(motivoDeclarado()).toBe('pagina');
    store.salvando.set(false);
    store.processoSeletivoId.set('id');
    expect(motivoDeclarado()).toBeNull();
  });
  it('informa o motivo da página para campos declarados quando a criação fica sem resposta', () => {
    store.criacaoIndefinida.set(true);
    expect(motivoDeclarado()).toBe('pagina');
  });
});
