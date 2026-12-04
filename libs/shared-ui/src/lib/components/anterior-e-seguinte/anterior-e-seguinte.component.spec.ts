import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { AnteriorESeguinteComponent } from './anterior-e-seguinte.component';

describe('AnteriorESeguinteComponent', () => {
  it('não mostra navegação sem destinos', () => {
    const fixture = TestBed.createComponent(AnteriorESeguinteComponent);
    fixture.componentRef.setInput('rotuloDaNavegacao', 'Seções');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('nav')).toBeNull();
  });

  it('mostra os destinos com seus nomes visíveis', () => {
    const fixture = TestBed.createComponent(AnteriorESeguinteComponent);
    fixture.componentRef.setInput('rotuloDaNavegacao', 'Seções');
    fixture.componentRef.setInput('anterior', 'Escolha do curso');
    fixture.componentRef.setInput('seguinte', 'Dados pessoais');
    fixture.detectChanges();
    const nav = fixture.nativeElement.querySelector('nav') as HTMLElement;
    const botoes = nav.querySelectorAll('button');
    expect(nav.getAttribute('aria-label')).toBe('Seções');
    expect(botoes[0].textContent).toContain('Voltar para Escolha do curso');
    expect(botoes[1].textContent).toContain('Avançar para Dados pessoais');
  });

  it('emite a direção acionada', () => {
    const fixture = TestBed.createComponent(AnteriorESeguinteComponent);
    fixture.componentRef.setInput('rotuloDaNavegacao', 'Seções');
    fixture.componentRef.setInput('anterior', 'Curso');
    fixture.componentRef.setInput('seguinte', 'Dados');
    const anterior = vi.fn();
    const seguinte = vi.fn();
    fixture.componentInstance.anteriorAcionado.subscribe(anterior);
    fixture.componentInstance.seguinteAcionado.subscribe(seguinte);
    fixture.detectChanges();
    const botoes = fixture.nativeElement.querySelectorAll(
      'button',
    ) as NodeListOf<HTMLButtonElement>;
    botoes[0].click();
    botoes[1].click();
    expect(anterior).toHaveBeenCalledOnce();
    expect(seguinte).toHaveBeenCalledOnce();
  });
});
