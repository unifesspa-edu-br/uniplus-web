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
});
