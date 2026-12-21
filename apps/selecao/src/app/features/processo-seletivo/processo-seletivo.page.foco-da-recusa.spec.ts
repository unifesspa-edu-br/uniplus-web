import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConducaoDoWizard } from './editor/conducao-do-wizard.service';
import { configurarPagina, montarPagina } from './processo-seletivo.page.testing';

describe('Foco das pendências no assistente', () => {
  beforeEach(configurarPagina);
  afterEach(() => TestBed.resetTestingModule());

  it('na Revisão, a pendência local deixa o foco no resumo', async () => {
    const { fixture, page, store } = montarPagina();
    document.body.appendChild(fixture.nativeElement);
    store.goTo(store.totalDePassos - 1);
    fixture.detectChanges();
    await page.nextOrPublish();
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('.step-error'));
  });

  it('na Revisão, a recusa de um passo anterior deixa o foco no resumo', async () => {
    const { fixture, page, store } = montarPagina();
    document.body.appendChild(fixture.nativeElement);
    const conducao = fixture.debugElement.injector.get(ConducaoDoWizard);
    const valido = { validar: () => ({ valid: true }) };
    const recusa = {
      ...valido,
      persistir: async () => ({ valid: false, messages: ['Recusada.'] }),
    };
    vi.spyOn(conducao, 'passoNo').mockImplementation((indice) => (indice === 2 ? recusa : valido));
    store.goTo(store.totalDePassos - 1);
    fixture.detectChanges();
    await page.nextOrPublish();
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('.step-error'));
  });

  it('a recusa do desempate recebe o foco após a troca de passo', async () => {
    const { fixture, store } = montarPagina();
    document.body.appendChild(fixture.nativeElement);
    const titulo = fixture.nativeElement.querySelector('.step-head h1') as HTMLElement;
    const focoNoTitulo = vi.spyOn(titulo, 'focus');
    const campo = document.createElement('input');
    campo.setAttribute('aria-invalid', 'true');
    fixture.nativeElement.querySelectorAll('.step-pane')[1].appendChild(campo);
    const conducao = fixture.debugElement.injector.get(ConducaoDoWizard);
    vi.spyOn(conducao, 'gravarDesempatePendente').mockResolvedValue({
      indice: 1,
      mensagens: ['Recusada.'],
    });
    await conducao.gravarEAvancar({
      validar: () => ({ valid: true }),
      persistir: async () => ({ valid: true }),
    });
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(store.passoAtual()).toBe(1);
    expect(focoNoTitulo).toHaveBeenCalled();
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('.step-error'));
  });

  it('a recusa recebe o foco mesmo quando há campo inválido visível', async () => {
    const { fixture } = montarPagina();
    document.body.appendChild(fixture.nativeElement);
    const conducao = fixture.debugElement.injector.get(ConducaoDoWizard);
    const campo = document.createElement('input');
    campo.setAttribute('aria-invalid', 'true');
    fixture.nativeElement.querySelector('.step-pane:not([hidden])').appendChild(campo);
    await conducao.gravarEAvancar({
      validar: () => ({ valid: true }),
      persistir: async () => ({ valid: false, messages: ['Recusada.'] }),
    });
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 30));
    const resumo = fixture.nativeElement.querySelector('.step-error');
    expect(document.activeElement).toBe(resumo);
    expect(document.activeElement).not.toBe(campo);
    expect(resumo.getAttribute('role')).toBe('group');
    expect(resumo.querySelector(`#${resumo.getAttribute('aria-labelledby')}`)).not.toBeNull();
  });
});
