import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { BotaoAbrirDocumentoComponent } from './botao-abrir-documento.component';

describe('BotaoAbrirDocumentoComponent', () => {
  it('inclui o texto visível no nome acessível antes e durante a abertura', () => {
    const fixture = TestBed.createComponent(BotaoAbrirDocumentoComponent);
    fixture.componentRef.setInput('documento', {
      documentoAPublicarId: 'doc-1',
      nomeArquivo: 'edital.pdf',
      nomeDeExibicao: null,
      tipoDeMidia: 'application/pdf',
      hashSha256: 'a'.repeat(64),
    });
    fixture.detectChanges();
    const botao = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(botao.textContent?.trim()).toBe('edital.pdf');
    expect(botao.getAttribute('aria-label')).toBe(
      'Abrir o documento edital.pdf (abre em nova aba)',
    );
    fixture.componentRef.setInput('abrindo', 'doc-1');
    fixture.detectChanges();
    expect(botao.textContent?.trim()).toBe('Abrindo…');
    expect(botao.getAttribute('aria-label')).toBe(
      'Abrindo… o documento edital.pdf (abre em nova aba)',
    );
  });
});
