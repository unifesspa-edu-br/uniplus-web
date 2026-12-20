import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { ApuracaoDaIdadeComponent } from './apuracao-da-idade.component';

function montar(tipo: string, parada = false) {
  TestBed.configureTestingModule({
    providers: [
      ProcessoSeletivoStore,
      { provide: MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, useValue: signal('motivo-da-pagina') },
    ],
  });
  const store = TestBed.inject(ProcessoSeletivoStore);
  store.patchObjectSection('formulario', {
    referenciaTemporal: { tipo, data: '', faseCodigo: '' },
  });
  store.salvando.set(parada);
  const tela = TestBed.createComponent(ApuracaoDaIdadeComponent);
  tela.detectChanges();
  return tela;
}

function campo(tela: ReturnType<typeof montar>, id: string): HTMLInputElement | HTMLSelectElement {
  const elemento = (tela.nativeElement as HTMLElement).querySelector<
    HTMLInputElement | HTMLSelectElement
  >(`#${id}`);
  expect(elemento).not.toBeNull();
  return elemento as HTMLInputElement | HTMLSelectElement;
}

describe('Motivo da edição parada na apuração da idade', () => {
  it('mantém referência da idade desabilitada e cita o motivo durante a parada', () => {
    const controle = campo(montar('DATA_ESPECIFICA', true), 'form-referencia-da-idade');
    expect(controle.disabled).toBe(true);
    expect(controle.getAttribute('aria-describedby')).toBe('motivo-da-pagina');
  });

  it('não cita o motivo em referência da idade com a edição liberada', () => {
    const controle = campo(montar('DATA_ESPECIFICA'), 'form-referencia-da-idade');
    expect(controle.getAttribute('aria-describedby')).toBeNull();
  });

  it('mantém data de apuração desabilitada e cita o motivo durante a parada', () => {
    const controle = campo(montar('DATA_ESPECIFICA', true), 'form-data');
    expect(controle.disabled).toBe(true);
    expect(controle.getAttribute('aria-describedby')).toBe('motivo-da-pagina');
  });

  it('não cita o motivo em data de apuração com a edição liberada', () => {
    const controle = campo(montar('DATA_ESPECIFICA'), 'form-data');
    expect(controle.getAttribute('aria-describedby')).toBeNull();
  });

  it('mantém fase de referência desabilitada e cita o motivo durante a parada', () => {
    const controle = campo(montar('INICIO_FASE', true), 'form-fase');
    expect(controle.disabled).toBe(true);
    expect(controle.getAttribute('aria-describedby')).toBe('motivo-da-pagina');
  });

  it('não cita o motivo em fase de referência com a edição liberada', () => {
    const controle = campo(montar('INICIO_FASE'), 'form-fase');
    expect(controle.getAttribute('aria-describedby')).toBeNull();
  });
});
