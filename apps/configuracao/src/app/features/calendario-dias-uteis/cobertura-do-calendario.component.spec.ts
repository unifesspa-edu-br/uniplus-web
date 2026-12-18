import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CoberturaDoCalendarioComponent } from './cobertura-do-calendario.component';

describe('CoberturaDoCalendarioComponent', () => {
  it('mostra o período declarado', () => {
    const fixture = TestBed.createComponent(CoberturaDoCalendarioComponent);
    fixture.componentRef.setInput('cobertura', { inicio: '2026-01-01', fim: '2026-12-31' });
    fixture.detectChanges();
    const elemento = fixture.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain('de 01/01/2026 a 31/12/2026');
    expect(elemento.querySelector('ui-tag')).toBeNull();
  });

  it('avisa quando não há cobertura declarada', () => {
    const fixture = TestBed.createComponent(CoberturaDoCalendarioComponent);
    fixture.componentRef.setInput('cobertura', null);
    fixture.detectChanges();
    const elemento = fixture.nativeElement as HTMLElement;
    expect(elemento.querySelector('ui-tag[variant="warning"]')?.textContent).toContain(
      'Cobertura não declarada',
    );
    expect(elemento.textContent).toContain('Não é usado pelo processo.');
  });
});
