import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ligarRelogioControlado } from '@uniplus/shared-testing';

import { ConferenciaDaGravacaoComponent, ESPERA_ATE_O_AVISO_MS } from './conferencia-da-gravacao';

describe('ConferenciaDaGravacaoComponent', () => {
  let fixture: ComponentFixture<ConferenciaDaGravacaoComponent>;
  let titulo: HTMLHeadingElement;

  const host = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const botao = (): HTMLButtonElement => host().querySelector('button') as HTMLButtonElement;
  const situacao = (): string => host().querySelector('[role="status"]')?.textContent?.trim() ?? '';
  function conferir(conferindo: boolean): void {
    fixture.componentRef.setInput('conferindo', conferindo);
    fixture.detectChanges();
    TestBed.tick();
  }
  function passar(milissegundos: number): void {
    vi.advanceTimersByTime(milissegundos);
    fixture.detectChanges();
  }
  /** Uma consulta que demora o bastante para o aviso aparecer. */
  function conferirComDemora(): void {
    conferir(true);
    passar(ESPERA_ATE_O_AVISO_MS);
  }

  beforeEach(() => {
    ligarRelogioControlado();
    titulo = document.createElement('h2');
    titulo.tabIndex = -1;
    document.body.append(titulo);
    fixture = TestBed.createComponent(ConferenciaDaGravacaoComponent);
    document.body.append(host());
    fixture.componentRef.setInput('destino', () => titulo);
    conferir(false);
  });

  afterEach(() => {
    titulo.remove();
    vi.useRealTimers();
  });

  it('sem consulta em curso, não mostra nada', () => {
    expect(host().childElementCount).toBe(0);
  });

  it('a consulta que responde logo não mostra nem anuncia nada', () => {
    conferir(true);
    passar(ESPERA_ATE_O_AVISO_MS - 1);
    expect(host().childElementCount).toBe(0);
    expect(fixture.componentInstance.visivel()).toBe(false);

    conferir(false);
    passar(ESPERA_ATE_O_AVISO_MS);

    expect(host().childElementCount).toBe(0);
  });

  it('a espera recomeça em cada consulta', () => {
    conferir(true);
    passar(ESPERA_ATE_O_AVISO_MS - 1);
    conferir(false);
    conferir(true);
    passar(ESPERA_ATE_O_AVISO_MS - 1);
    expect(host().childElementCount).toBe(0);

    passar(1);

    expect(host().querySelector('[role="alert"]')).not.toBeNull();
  });

  it('a demora de uma consulta não adianta o aviso da seguinte', () => {
    conferirComDemora();
    conferir(false);
    conferir(true);

    expect(host().childElementCount).toBe(0);
  });

  it('o relógio é cancelado quando a consulta termina', () => {
    conferir(true);
    expect(vi.getTimerCount()).toBe(1);

    conferir(false);

    expect(vi.getTimerCount()).toBe(0);
  });

  it('o relógio é cancelado quando a tela fecha', () => {
    conferir(true);

    fixture.destroy();

    expect(vi.getTimerCount()).toBe(0);
  });

  it('quando a consulta demora, anuncia o que acontece e oferece pedir de novo', () => {
    conferirComDemora();

    const anunciado = host().querySelector('[role="alert"]');
    expect(anunciado?.textContent).toContain('Conferindo o que foi gravado');
    expect(anunciado?.querySelector('p:not(.alert__title)')?.textContent?.trim()).toBe(
      'A conferência está demorando. Aguarde ou peça a conferência de novo.',
    );
    expect(anunciado?.contains(botao())).toBe(false);
  });

  it('diz que nada se perdeu só onde quem usa garante isso', () => {
    fixture.componentRef.setInput('preenchimentoMantido', true);
    conferirComDemora();

    expect(host().textContent).toContain(
      'peça a conferência de novo: o que você preencheu não foi perdido.',
    );
  });

  it('a cada pedido, avisa quem usa e diz que o pedido foi feito, sem perder o foco', () => {
    const pedido = vi.fn();
    fixture.componentInstance.conferirDeNovo.subscribe(pedido);
    conferirComDemora();
    botao().focus();

    botao().click();
    fixture.detectChanges();
    expect(situacao()).toBe('Conferência pedida de novo.');
    botao().click();
    fixture.detectChanges();

    expect(situacao()).toBe('Conferência pedida de novo 2 vezes.');
    expect(pedido).toHaveBeenCalledTimes(2);
    expect(document.activeElement).toBe(botao());
  });

  it('a consulta seguinte recomeça a contagem dos pedidos', () => {
    conferirComDemora();
    botao().click();
    conferir(false);
    conferirComDemora();

    expect(situacao()).toBe('');
  });

  it('ao terminar, leva ao destino o foco que estava no botão', () => {
    conferirComDemora();
    botao().focus();

    conferir(false);

    expect(document.activeElement).toBe(titulo);
  });

  it('ao terminar, não tira o foco de onde a pessoa está', () => {
    const campo = document.createElement('input');
    document.body.append(campo);
    conferirComDemora();
    campo.focus();

    conferir(false);

    expect(document.activeElement).toBe(campo);
    campo.remove();
  });
});
