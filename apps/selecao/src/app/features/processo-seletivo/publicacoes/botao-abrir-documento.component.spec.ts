import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { BotaoAbrirDocumentoComponent } from './botao-abrir-documento.component';

function criarBotao(): ComponentFixture<BotaoAbrirDocumentoComponent> {
  const fixture = TestBed.createComponent(BotaoAbrirDocumentoComponent);
  fixture.componentRef.setInput('documento', {
    documentoAPublicarId: 'doc-1',
    nomeArquivo: 'edital.pdf',
    nomeDeExibicao: null,
    tipoDeMidia: 'application/pdf',
    hashSha256: 'a'.repeat(64),
  });
  fixture.detectChanges();
  return fixture;
}

function botaoDe(fixture: ComponentFixture<BotaoAbrirDocumentoComponent>): HTMLButtonElement {
  return fixture.nativeElement.querySelector('button') as HTMLButtonElement;
}

describe('BotaoAbrirDocumentoComponent', () => {
  it('mostra o nome do arquivo e o inclui no nome acessível', () => {
    const botao = botaoDe(criarBotao());

    expect(botao.textContent?.trim()).toBe('edital.pdf');
    expect(botao.getAttribute('aria-label')).toBe(
      'Abrir o documento edital.pdf (abre em nova aba)',
    );
  });

  it('mostra «Abrindo…» e o inclui no nome acessível durante a abertura', () => {
    const fixture = criarBotao();
    fixture.componentRef.setInput('abrindo', 'doc-1');
    fixture.detectChanges();
    const botao = botaoDe(fixture);

    expect(botao.textContent?.trim()).toBe('Abrindo…');
    expect(botao.getAttribute('aria-label')).toBe(
      'Abrindo… o documento edital.pdf (abre em nova aba)',
    );
  });
  it('descreve a espera e recusa cliques enquanto qualquer documento abre', () => {
    const fixture = criarBotao();
    const abrir = vi.fn();
    fixture.componentInstance.abrir.subscribe(abrir);
    expect(botaoDe(fixture).hasAttribute('aria-describedby')).toBe(false);
    for (const documento of ['doc-1', 'doc-2']) {
      fixture.componentRef.setInput('abrindo', documento);
      fixture.detectChanges();
      expect(botaoDe(fixture).getAttribute('aria-describedby')).toBe('pub-page-espera-da-abertura');
      expect(botaoDe(fixture).getAttribute('aria-disabled')).toBe('true');
      botaoDe(fixture).click();
    }
    expect(abrir).not.toHaveBeenCalled();
  });
});
