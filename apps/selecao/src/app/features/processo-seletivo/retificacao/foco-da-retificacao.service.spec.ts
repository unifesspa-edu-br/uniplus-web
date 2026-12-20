import { ElementRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { FocoDaRetificacao } from './foco-da-retificacao.service';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import { LeituraDosPreliminaresAbertos } from './leitura-dos-preliminares-abertos';

describe('foco da retificação', () => {
  let host: HTMLElement;
  let foco: FocoDaRetificacao;
  const primeira = vi.fn<() => { id: string } | null>();
  beforeEach(() => {
    host = document.createElement('div');
    document.body.append(host);
    primeira.mockReset();
    TestBed.configureTestingModule({
      providers: [
        FocoDaRetificacao,
        { provide: ElementRef, useValue: new ElementRef(host) },
        { provide: RetificacaoEmEdicao, useValue: { entradasInvalidas: { primeira } } },
        { provide: PublicacaoDaRetificacao, useValue: {} },
        { provide: LeituraDosPreliminaresAbertos, useValue: { conferida: signal(false) } },
      ],
    });
    foco = TestBed.inject(FocoDaRetificacao);
  });
  afterEach(() => host.remove());
  it('prossegue quando não há entrada inválida', () => {
    primeira.mockReturnValue(null);
    expect(foco.focarEntradaInvalida(vi.fn())).toBe(false);
  });
  it('foca a entrada inválida visível', () => {
    host.innerHTML = '<input id="entrada">';
    primeira.mockReturnValue({ id: 'entrada' });
    expect(foco.focarEntradaInvalida(vi.fn())).toBe(true);
    expect(document.activeElement).toBe(host.firstElementChild);
  });
  it('encaminha a entrada oculta à banca', () => {
    host.innerHTML = '<div hidden><input id="entrada"></div>';
    primeira.mockReturnValue({ id: 'entrada' });
    const focarBanca = vi.fn();
    expect(foco.focarEntradaInvalida(focarBanca)).toBe(true);
    expect(focarBanca).toHaveBeenCalledWith('entrada');
  });
  it('foca a lista pendente e limpa a pendência', () => {
    host.innerHTML = '<div id="retificacao-ciclos-novos" tabindex="-1"></div>';
    foco.cicloPendente.set(true);
    foco.focarListaPendente();
    expect(document.activeElement).toBe(host.firstElementChild);
    expect(foco.cicloPendente()).toBe(false);
  });
  it('mantém a pendência quando a lista ainda não existe', () => {
    foco.cicloPendente.set(true);
    foco.focarListaPendente();
    expect(foco.cicloPendente()).toBe(true);
  });
});
