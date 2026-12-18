import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { AtendimentoPassoComponent } from './atendimento.component';
import {
  CONDICOES,
  ROTA_ATENDIMENTO,
  montarPassoDeAtendimento,
} from './atendimento.component.testing';

const TEXTO = 'A publicação de processo com prova presencial exige ao menos um item de atendimento';

describe('item de atendimento exigido na publicação', () => {
  let fixture: ComponentFixture<AtendimentoPassoComponent>;
  let store: ProcessoSeletivoStore;
  let controller: HttpTestingController;
  beforeEach(async () => {
    ({ fixture, store, controller } = await montarPassoDeAtendimento());
    store.provaPresencialGravada.set({ temProvaPresencial: true, municipios: [] });
  });
  afterEach(() => controller.verify());
  function aviso(): boolean {
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).textContent?.includes(TEXTO) ?? false;
  }
  it('mostra o aviso com prova presencial e sem item', () => {
    expect(aviso()).toBe(true);
  });
  it('oculta o aviso quando há condição marcada', () => {
    store.patchObjectSection('atendimento', { condicoes: [CONDICOES[0]] });
    expect(aviso()).toBe(false);
  });
  it('não mostra aviso sem prova presencial', () => {
    store.provaPresencialGravada.set({ temProvaPresencial: false, municipios: [] });
    expect(aviso()).toBe(false);
  });
  it('não mostra aviso quando a prova não foi declarada', () => {
    store.provaPresencialGravada.set(null);
    expect(aviso()).toBe(false);
    store.provaPresencialGravada.set({ temProvaPresencial: null, municipios: [] });
    expect(aviso()).toBe(false);
  });
  it('não mostra aviso em consulta', () => {
    store.publicacaoNaoConfirmada.set(true);
    expect(aviso()).toBe(false);
  });
  it('valida o rascunho vazio mesmo com prova presencial', () => {
    expect(fixture.componentInstance.validar().valid).toBe(true);
  });
  it('grava o rascunho vazio mesmo com prova presencial', async () => {
    const gravacao = fixture.componentInstance.persistir();
    const requisicao = controller.expectOne(ROTA_ATENDIMENTO);
    expect(requisicao.request.method).toBe('PUT');
    requisicao.flush(null, { status: 204, statusText: 'No Content' });
    expect((await gravacao).valid).toBe(true);
  });
});
