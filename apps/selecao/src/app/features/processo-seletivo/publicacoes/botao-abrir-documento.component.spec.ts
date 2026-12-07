import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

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
});
