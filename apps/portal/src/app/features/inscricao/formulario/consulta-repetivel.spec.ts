import { EMPTY, Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { ConsultaRepetivel } from './consulta-repetivel';

describe('ConsultaRepetivel', () => {
  function consultarDuasVezes() {
    const consulta = new ConsultaRepetivel();
    const respostas = [new Subject<string>(), new Subject<string>()];
    let feitas = 0;
    const recebidas = vi.fn();
    const acompanhada = consulta
      .acompanhar(() => respostas[feitas++])
      .subscribe({ next: recebidas });
    consulta.conferirDeNovo();
    return { consulta, respostas, recebidas, acompanhada };
  }

  it('entrega só a resposta da consulta mais recente e termina com ela', () => {
    const { consulta, respostas, recebidas, acompanhada } = consultarDuasVezes();

    respostas[0].next('atrasada');
    expect(recebidas).not.toHaveBeenCalled();
    expect(consulta.conferindo()).toBe(true);
    respostas[1].next('nova');

    expect(recebidas.mock.calls).toEqual([['nova']]);
    expect(consulta.conferindo()).toBe(false);
    expect(acompanhada.closed).toBe(true);
  });

  it('abandonada, cancela a consulta em curso e deixa de conferir', () => {
    const { consulta, respostas, acompanhada } = consultarDuasVezes();

    acompanhada.unsubscribe();

    expect(respostas.some((resposta) => resposta.observed)).toBe(false);
    expect(consulta.conferindo()).toBe(false);
  });

  it('sem o que consultar, termina sem segurar a tela', () => {
    const consulta = new ConsultaRepetivel();
    const terminou = vi.fn();

    consulta.acompanhar(() => EMPTY).subscribe({ complete: terminou });

    expect(terminou).toHaveBeenCalledOnce();
    expect(consulta.conferindo()).toBe(false);
  });
});
