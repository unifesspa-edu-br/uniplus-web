import { DestroyRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ReleituraEnquantoProcessa,
  type FimDaLeitura,
  type RitmoDaReleitura,
} from './releitura-enquanto-processa';

const EM_CURSO: FimDaLeitura = { tipo: 'lida', emProcessamento: true };
const CONCLUIDA: FimDaLeitura = { tipo: 'lida', emProcessamento: false };
const FALHOU: FimDaLeitura = { tipo: 'falhou' };
const UM_MINUTO = 60_000;
const RITMO: RitmoDaReleitura = {
  esperasEmMs: [5_000, 10_000, 15_000, 30_000],
  limiteDeReleituras: 14,
  limiteDeFalhasSeguidas: 3,
};

let visibilidade: DocumentVisibilityState = 'visible';

function mudarAAba(para: DocumentVisibilityState): void {
  visibilidade = para;
  document.dispatchEvent(new Event('visibilitychange'));
}

function montar() {
  const reler = vi.fn();
  const acompanhamento = new ReleituraEnquantoProcessa(
    reler,
    document,
    TestBed.inject(DestroyRef),
    RITMO,
  );
  const passar = (milissegundos: number) => vi.advanceTimersByTimeAsync(milissegundos);
  return { reler, acompanhamento, passar };
}

describe('ReleituraEnquantoProcessa', () => {
  beforeEach(() => {
    visibilidade = 'visible';
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibilidade);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('espera 5, 10 e 15 segundos e depois 30, contados do fim de cada leitura', async () => {
    const { reler, acompanhamento, passar } = montar();

    for (const [indice, espera] of [5_000, 10_000, 15_000, 30_000, 30_000].entries()) {
      acompanhamento.aoTerminarALeitura(EM_CURSO);
      await passar(espera - 1);
      expect(reler).toHaveBeenCalledTimes(indice);
      await passar(1);
      expect(reler).toHaveBeenCalledTimes(indice + 1);
    }
  });

  it('não agenda outra leitura enquanto a anterior não termina', async () => {
    const { reler, acompanhamento, passar } = montar();
    acompanhamento.aoTerminarALeitura(EM_CURSO);

    await passar(UM_MINUTO);

    expect(reler).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['o processamento termina', CONCLUIDA],
    ['a leitura é recusada', { tipo: 'recusada' } as const],
  ])('para quando %s', async (_caso, fim) => {
    const { reler, acompanhamento, passar } = montar();
    acompanhamento.aoTerminarALeitura(EM_CURSO);
    acompanhamento.aoTerminarALeitura(fim);

    await passar(UM_MINUTO);

    expect(reler).not.toHaveBeenCalled();
  });

  it('insiste depois de uma falha e para na terceira seguida', async () => {
    const { reler, acompanhamento, passar } = montar();
    acompanhamento.aoTerminarALeitura(EM_CURSO);
    for (const fim of [FALHOU, FALHOU, FALHOU]) {
      await passar(UM_MINUTO);
      acompanhamento.aoTerminarALeitura(fim);
    }

    await passar(UM_MINUTO);

    expect(reler).toHaveBeenCalledTimes(3);
  });

  it('diz que parou com o processamento em curso, e deixa de dizer quando recomeça', async () => {
    const { acompanhamento, passar } = montar();
    acompanhamento.aoTerminarALeitura(EM_CURSO);
    for (const fim of [FALHOU, FALHOU]) {
      await passar(UM_MINUTO);
      acompanhamento.aoTerminarALeitura(fim);
      expect(acompanhamento.parou()).toBe(false);
    }
    await passar(UM_MINUTO);
    acompanhamento.aoTerminarALeitura(FALHOU);
    expect(acompanhamento.parou()).toBe(true);

    acompanhamento.recomecar();

    expect(acompanhamento.parou()).toBe(false);
  });

  it('não diz que parou quando o processamento termina ou a leitura é recusada', () => {
    const { acompanhamento } = montar();

    for (const fim of [FALHOU, CONCLUIDA, { tipo: 'recusada' } as const]) {
      acompanhamento.aoTerminarALeitura(fim);
      expect(acompanhamento.parou()).toBe(false);
    }
  });

  it('não repete a primeira leitura que falha', async () => {
    const { reler, acompanhamento, passar } = montar();
    acompanhamento.aoTerminarALeitura(FALHOU);

    await passar(UM_MINUTO);

    expect(reler).not.toHaveBeenCalled();
  });

  it('para na décima quarta releitura, e recomeça quando pedem', async () => {
    const { reler, acompanhamento, passar } = montar();
    for (let leitura = 0; leitura < 20; leitura += 1) {
      acompanhamento.aoTerminarALeitura(EM_CURSO);
      await passar(UM_MINUTO);
    }
    expect(reler).toHaveBeenCalledTimes(14);
    expect(acompanhamento.parou()).toBe(true);

    acompanhamento.recomecar();
    acompanhamento.aoTerminarALeitura(EM_CURSO);
    await passar(5_000);

    expect(reler).toHaveBeenCalledTimes(15);
  });

  it('com a aba oculta não relê, e relê na hora quando a pessoa volta', async () => {
    const { reler, acompanhamento, passar } = montar();
    acompanhamento.aoTerminarALeitura(EM_CURSO);
    mudarAAba('hidden');
    await passar(UM_MINUTO);
    expect(reler).not.toHaveBeenCalled();

    mudarAAba('visible');

    expect(reler).toHaveBeenCalledTimes(1);
  });

  it('a leitura que termina com a aba oculta só se repete na volta', async () => {
    const { reler, acompanhamento, passar } = montar();
    mudarAAba('hidden');
    acompanhamento.aoTerminarALeitura(EM_CURSO);
    await passar(UM_MINUTO);
    expect(reler).not.toHaveBeenCalled();

    mudarAAba('visible');

    expect(reler).toHaveBeenCalledTimes(1);
  });

  it('ocultar e voltar à aba não devolve as falhas já contadas', async () => {
    const { reler, acompanhamento, passar } = montar();
    acompanhamento.aoTerminarALeitura(EM_CURSO);
    for (const fim of [FALHOU, FALHOU]) {
      await passar(UM_MINUTO);
      acompanhamento.aoTerminarALeitura(fim);
    }
    mudarAAba('hidden');
    mudarAAba('visible');
    acompanhamento.aoTerminarALeitura(FALHOU);

    await passar(UM_MINUTO);

    expect(reler).toHaveBeenCalledTimes(3);
    expect(acompanhamento.parou()).toBe(true);
  });

  it('não relê na volta quando nada ficou por reler', () => {
    const { reler, acompanhamento } = montar();
    acompanhamento.aoTerminarALeitura(CONCLUIDA);

    mudarAAba('hidden');
    mudarAAba('visible');

    expect(reler).not.toHaveBeenCalled();
  });

  it('não relê depois de sair da tela', async () => {
    const { reler, acompanhamento, passar } = montar();
    acompanhamento.aoTerminarALeitura(EM_CURSO);

    TestBed.resetTestingModule();
    mudarAAba('hidden');
    mudarAAba('visible');
    await passar(UM_MINUTO);

    expect(reler).not.toHaveBeenCalled();
  });
});
