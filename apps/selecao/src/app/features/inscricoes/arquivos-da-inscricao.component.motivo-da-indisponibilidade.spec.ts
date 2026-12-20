import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { ArquivosDaInscricaoComponent } from './arquivos-da-inscricao.component';
import { FERNANDA } from './detalhe-da-inscricao-dados.testing';
import { arquivosExibidos } from './exibicao-da-inscricao';

const arquivos = arquivosExibidos(FERNANDA);
const proprio = 'Aguarde: este arquivo está sendo aberto.';
const outro = 'Aguarde a abertura do outro arquivo.';

function criar(abrindo: string | null, quantidade = 2) {
  const fixture = TestBed.createComponent(ArquivosDaInscricaoComponent);
  fixture.componentRef.setInput('arquivos', arquivos.slice(0, quantidade));
  fixture.componentRef.setInput('abrindo', abrindo);
  fixture.detectChanges();
  return fixture;
}

function descricao(host: HTMLElement, botao: HTMLButtonElement | null): string | undefined {
  const id = botao?.getAttribute('aria-describedby');
  return Array.from(host.querySelectorAll('[id]'))
    .find((elemento) => elemento.id === id)
    ?.textContent?.trim();
}

describe('motivo da indisponibilidade de abrir', () => {
  it('associa cada botão à frase correspondente', () => {
    const host: HTMLElement = criar(arquivos[0].id).nativeElement;
    const botoes = host.querySelectorAll('button');
    expect(descricao(host, botoes[0])).toBe(proprio);
    expect(descricao(host, botoes[1])).toBe(outro);
  });

  it('mostra uma única frase para os outros arquivos', () => {
    const host: HTMLElement = criar(arquivos[0].id).nativeElement;
    expect(
      Array.from(host.querySelectorAll('p')).filter((p) => p.textContent?.trim() === outro),
    ).toHaveLength(1);
  });

  it('não descreve botões nem mostra frases quando não há abertura', () => {
    const host: HTMLElement = criar(null).nativeElement;
    expect(
      Array.from(host.querySelectorAll('button')).every((b) => !b.hasAttribute('aria-describedby')),
    ).toBe(true);
    expect(host.textContent).not.toContain(proprio);
    expect(host.textContent).not.toContain(outro);
  });

  it('mostra apenas a frase própria quando há um arquivo', () => {
    const host: HTMLElement = criar(arquivos[0].id, 1).nativeElement;
    expect(descricao(host, host.querySelector('button'))).toBe(proprio);
    expect(host.textContent).not.toContain(outro);
  });

  it('bloqueia o único arquivo quando outro está abrindo', () => {
    const fixture = criar(arquivos[1].id, 1);
    const host: HTMLElement = fixture.nativeElement;
    const botao = host.querySelector('button');
    const emitir = vi.fn();
    fixture.componentInstance.abrir.subscribe(emitir);
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(descricao(host, botao)).toBe(outro);
    botao?.click();
    expect(emitir).not.toHaveBeenCalled();
  });

  it('não emite ao clicar em botão indisponível', () => {
    const fixture = criar(arquivos[0].id);
    const emitir = vi.fn();
    fixture.componentInstance.abrir.subscribe(emitir);
    fixture.nativeElement
      .querySelectorAll('button')
      .forEach((botao: HTMLButtonElement) => botao.click());
    expect(emitir).not.toHaveBeenCalled();
  });

  it('mantém botões focáveis e identificadores únicos entre instâncias', () => {
    const hosts: HTMLElement[] = [
      criar(arquivos[0].id).nativeElement,
      criar(arquivos[0].id).nativeElement,
    ];
    const elementos = hosts.flatMap((host) => Array.from(host.querySelectorAll('[id]')));
    expect(new Set(elementos.map((elemento) => elemento.id)).size).toBe(elementos.length);
    expect(
      hosts.every((host) =>
        Array.from(host.querySelectorAll('button')).every((b) => !b.hasAttribute('disabled')),
      ),
    ).toBe(true);
  });

  it('associa a frase própria ao arquivo que está abrindo', () => {
    const host: HTMLElement = criar(arquivos[0].id).nativeElement;
    expect(host.textContent).toContain(outro);
    expect(descricao(host, host.querySelector('button'))).toBe(proprio);
  });
});
