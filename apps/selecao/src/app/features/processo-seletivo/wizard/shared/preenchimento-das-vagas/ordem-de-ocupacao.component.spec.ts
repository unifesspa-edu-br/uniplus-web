import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { OrdemDeOcupacaoComponent } from './ordem-de-ocupacao.component';

describe('OrdemDeOcupacaoComponent', () => {
  it('mostra a ordem e os nomes sem controles de edição', () => {
    const f = TestBed.createComponent(OrdemDeOcupacaoComponent);
    f.componentRef.setInput('ordem', ['AC', 'AC_PCD']);
    f.componentRef.setInput('rotulos', { AC: 'Ampla' });
    f.detectChanges();
    expect(f.nativeElement.querySelector('ol').textContent).toContain('AC — Ampla');
    expect(f.nativeElement.querySelector('input, button')).toBeNull();
  });

  it('numera as modalidades com a lista numerada do sistema, sem mudar o papel dela', () => {
    const f = TestBed.createComponent(OrdemDeOcupacaoComponent);
    f.componentRef.setInput('ordem', ['AC', 'AC_PCD']);
    f.detectChanges();
    const lista = (f.nativeElement as HTMLElement).querySelector('ol');
    expect(lista?.classList).toContain('u-list');
    expect(lista?.classList).toContain('u-list--ordered');
    expect(lista?.hasAttribute('role')).toBe(false);
    expect([...(lista?.children ?? [])].map(({ tagName }) => tagName)).toEqual(['LI', 'LI']);
  });
});
