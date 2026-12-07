import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { acompanharVerificacao, faseDaSituacaoDoArquivo } from './verificacao-do-arquivo';

function prepararConsultaPendente(consultar: ReturnType<typeof vi.fn<() => Promise<unknown>>>) {
  let responder: () => void = () => undefined;
  consultar.mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        responder = resolve;
      }),
  );
  return () => responder();
}

describe('Acompanhamento da situação do arquivo', () => {
  const situacao = signal(false);
  const consultar = vi.fn<() => Promise<unknown>>();

  beforeEach(() => {
    vi.useFakeTimers();
    situacao.set(false);
    consultar.mockReset().mockResolvedValue(undefined);
    TestBed.runInInjectionContext(() =>
      acompanharVerificacao({
        haArquivoEmVerificacao: situacao,
        consultar,
      }),
    );
    TestBed.tick();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
  });

  it('consulta enquanto houver arquivo e para ao receber resultado', async () => {
    situacao.set(true);
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(1000);
    expect(consultar).toHaveBeenCalledTimes(1);
    situacao.set(false);
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(consultar).toHaveBeenCalledTimes(1);
  });

  it('aguarda o fim da consulta sem sobreposição', async () => {
    const responder = prepararConsultaPendente(consultar);
    situacao.set(true);
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(consultar).toHaveBeenCalledTimes(1);
    responder();
    await vi.advanceTimersByTimeAsync(1999);
    expect(consultar).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(consultar).toHaveBeenCalledTimes(2);
  });

  it('repete após falha, inclusive erro lançado pela consulta', async () => {
    consultar.mockImplementationOnce(() => {
      throw new Error('Falha');
    });
    consultar.mockRejectedValueOnce(new Error('Falha'));
    situacao.set(true);
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(7000);
    expect(consultar).toHaveBeenCalledTimes(3);
  });

  it('não reagenda quando outra mudança mantém o booleano', async () => {
    const progresso = signal(1);
    TestBed.runInInjectionContext(() =>
      acompanharVerificacao({
        haArquivoEmVerificacao: () => progresso() > 0,
        consultar,
      }),
    );
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(900);
    progresso.set(2);
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(100);
    expect(consultar).toHaveBeenCalledTimes(1);
  });

  it('não reagenda quando a resposta chega após a destruição', async () => {
    const responder = prepararConsultaPendente(consultar);
    situacao.set(true);
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(1000);
    TestBed.resetTestingModule();
    responder();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(consultar).toHaveBeenCalledTimes(1);
  });

  it('não consulta se a destruição ocorre ao terminar a espera', async () => {
    situacao.set(true);
    TestBed.tick();
    vi.advanceTimersByTime(1000);
    TestBed.resetTestingModule();
    await vi.advanceTimersByTimeAsync(0);
    expect(consultar).not.toHaveBeenCalled();
  });

  it('cancela a espera ao destruir', async () => {
    situacao.set(true);
    TestBed.tick();
    TestBed.resetTestingModule();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(consultar).not.toHaveBeenCalled();
  });
});

describe('Fase da situação do arquivo', () => {
  it.each([
    ['EM_VERIFICACAO', 'verificando'],
    ['CONFIRMADO', 'confirmado'],
    ['RECUSADO', 'erro'],
    ['REENVIO_NECESSARIO', 'erro'],
    ['PENDENTE', null],
    ['OUTRO', null],
    ['', null],
  ])('traduz %s para %s', (codigo, fase) => {
    expect(faseDaSituacaoDoArquivo(codigo)).toBe(fase);
  });
});
