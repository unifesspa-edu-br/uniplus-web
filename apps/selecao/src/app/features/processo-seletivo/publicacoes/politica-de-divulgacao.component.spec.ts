import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { describe, expect, it } from 'vitest';

import { PoliticaDeDivulgacaoComponent } from './politica-de-divulgacao.component';

function criar(): HTMLElement {
  const fixture = TestBed.createComponent(PoliticaDeDivulgacaoComponent);
  fixture.componentRef.setInput('politica', { campos: ['Nome'], justificativa: null });
  fixture.componentRef.setInput('confirmacao', new FormControl(false, { nonNullable: true }));
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('PoliticaDeDivulgacaoComponent', () => {
  it('é a região "Política de divulgação do certame" para o leitor de tela', () => {
    const host = criar();

    expect(host.getAttribute('role')).toBe('region');
    const titulo = host.querySelector(`#${host.getAttribute('aria-labelledby')}`);
    expect(titulo?.textContent).toContain('Política de divulgação do certame');
  });
});
