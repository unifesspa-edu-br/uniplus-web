import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { describe, expect, it } from 'vitest';

import { PoliticaDeDivulgacaoComponent } from './politica-de-divulgacao.component';

function criar(daChamada = false): HTMLElement {
  const fixture = TestBed.createComponent(PoliticaDeDivulgacaoComponent);
  fixture.componentRef.setInput('daChamada', daChamada);
  fixture.componentRef.setInput('politica', { campos: ['Nome'], justificativa: null });
  fixture.componentRef.setInput('confirmacao', new FormControl(false, { nonNullable: true }));
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('PoliticaDeDivulgacaoComponent', () => {
  it.each([
    [false, 'O edital vigente permite que o resultado mostre'],
    [true, 'O edital que vale para esta chamada permite que o resultado mostre'],
  ])('diz de qual edital vem a permissão (chamada: %s)', (daChamada, frase) => {
    const dica = criar(daChamada).querySelector('#pub-politica-dica');

    expect(dica?.textContent?.trim().startsWith(frase)).toBe(true);
  });

  it('é a região "Política de divulgação do certame" para o leitor de tela', () => {
    const host = criar();

    expect(host.getAttribute('role')).toBe('region');
    const titulo = host.querySelector(`#${host.getAttribute('aria-labelledby')}`);
    expect(titulo?.textContent).toContain('Política de divulgação do certame');
  });
});
