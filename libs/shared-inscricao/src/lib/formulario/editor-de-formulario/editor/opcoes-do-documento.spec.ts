import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { OpcoesDoDocumentoComponent } from './opcoes-do-documento';

describe('Documento de identificação', () => {
  it('apresenta a lista fixa sem controles e explica como solicitar outro documento', () => {
    const fixture = TestBed.createComponent(OpcoesDoDocumentoComponent);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect([...tela.querySelectorAll('li')].map((item) => item.textContent?.trim())).toEqual([
      'RG',
      'CIN',
    ]);
    expect(tela.querySelector('ul')?.getAttribute('aria-label')).toBe(
      'Documentos de identificação aceitos',
    );
    expect(tela.querySelector('input, button, select, textarea')).toBeNull();
    expect(tela.textContent).toContain('única para todos os processos');
    expect(tela.textContent).toContain('acrescente um campo ao formulário');
  });
});
