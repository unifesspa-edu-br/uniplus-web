import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import { ListaDeBancasComponent } from './lista-de-bancas.component';

describe('motivo de indisponibilidade da lista de bancas', () => {
  let fixture: ComponentFixture<ListaDeBancasComponent>;
  let aviso: HTMLElement;
  const raiz = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ListaDeBancasComponent] }).compileComponents();
    fixture = TestBed.createComponent(ListaDeBancasComponent);
    fixture.componentRef.setInput('idBase', 'bancas');
    fixture.componentRef.setInput('bancas', []);
    fixture.componentRef.setInput('tipos', [{ id: 'entrevista', rotulo: 'Entrevista' }]);
    fixture.componentRef.setInput('idDoAvisoDaIndisponibilidade', 'aviso');
    aviso = document.createElement('p');
    aviso.id = 'aviso';
    aviso.textContent = 'Edição indisponível.';
    document.body.append(aviso, raiz());
  });

  afterEach(() => {
    aviso.remove();
    raiz().remove();
  });

  it('descreve o grupo e mantém o botão focável e sem efeito quando parada', () => {
    fixture.componentRef.setInput('edicaoLiberada', false);
    fixture.detectChanges();
    const select = raiz().querySelector('select');
    const botao = raiz().querySelector('button');
    const grupo = raiz().querySelector('[role=group]');
    if (!select || !botao || !grupo) throw new Error('Controles não encontrados');
    const emitir = vi.fn();
    fixture.componentInstance.bancasChange.subscribe(emitir);
    expect(document.getElementById('aviso')).toBe(aviso);
    expect(select.disabled).toBe(true);
    expect(select.getAttribute('aria-describedby')).toBe('bancas-recurso-ajuda');
    expect(select.getAttribute('aria-describedby')?.split(' ')).not.toContain('aviso');
    expect(grupo.getAttribute('aria-describedby')).toBe('aviso');
    expect(grupo.getAttribute('aria-labelledby')).toBe(botao.id);
    expect(botao.textContent?.trim()).toBe('Acrescentar banca');
    expect(botao.getAttribute('aria-describedby')).toBe('aviso');
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.disabled).toBe(false);
    expect(botao.tabIndex).toBeGreaterThanOrEqual(0);
    const anuncio = raiz().querySelector('[role="status"]');
    expect(anuncio).not.toBeNull();
    expect(anuncio?.textContent?.trim()).toBe('');
    botao.focus();
    botao.click();
    fixture.detectChanges();
    expect(anuncio?.textContent?.trim()).toBe('');
    expect(emitir).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(botao);
  });

  it('não associa o aviso quando a edição está liberada', () => {
    fixture.componentRef.setInput('idDoAvisoDaIndisponibilidade', null);
    fixture.detectChanges();
    const select = raiz().querySelector('select');
    const botao = raiz().querySelector('button');
    const grupo = raiz().querySelector('[role=group]');
    if (!select || !botao || !grupo) throw new Error('Controles não encontrados');
    expect(select.getAttribute('aria-describedby') ?? '').not.toContain('aviso');
    expect(botao.getAttribute('aria-describedby')).toBeNull();
    expect(grupo.getAttribute('aria-describedby')).toBeNull();
  });

  it('não descreve nem bloqueia o botão quando a edição está liberada, mesmo com o aviso informado', () => {
    fixture.componentRef.setInput('edicaoLiberada', true);
    fixture.componentRef.setInput('idDoAvisoDaIndisponibilidade', 'aviso');
    fixture.detectChanges();
    const botao = raiz().querySelector('button');
    const grupo = raiz().querySelector('[role=group]');
    if (!botao || !grupo) throw new Error('Controles não encontrados');
    expect(document.getElementById('aviso')).toBe(aviso);
    expect(botao.textContent?.trim()).toBe('Acrescentar banca');
    expect(grupo.getAttribute('aria-describedby')).toBeNull();
    expect(botao.getAttribute('aria-describedby')).toBeNull();
    expect(botao.getAttribute('aria-disabled')).toBeNull();
  });

  it.each([false, true])(
    'não apresenta violações axe com edição liberada: %s',
    async (liberada) => {
      fixture.componentRef.setInput('edicaoLiberada', liberada);
      fixture.componentRef.setInput('idDoAvisoDaIndisponibilidade', liberada ? null : 'aviso');
      fixture.detectChanges();
      const resultado = await axe.run(raiz(), { rules: { region: { enabled: false } } });
      expect(resultado.violations).toEqual([]);
      expect(raiz().querySelector('button')?.tabIndex).toBeGreaterThanOrEqual(0);
    },
  );
});
