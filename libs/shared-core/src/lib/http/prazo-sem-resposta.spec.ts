import {
  HttpEvent,
  HttpEventType,
  HttpRequest,
  HttpResponse,
  type HttpUploadProgressEvent,
} from '@angular/common/http';
import type { TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiFailure, ApiResult } from './api-result';
import { apiResultInterceptor } from './api-result.interceptor';
import { AmbienteHttp, prepararAmbienteHttp } from './api-result.interceptor.testing';
import { EnvioDoComando } from './envio-do-comando';
import { CLIENT_PROBLEM_CODES } from './problem-details';
import { ehMetodoDeEnvio } from './prazo-sem-resposta';

const URL = '/api/ingresso/chamadas';
const SEGUNDO = 1000;
const PRAZO = 60 * SEGUNDO;
const CORPO = { motivo: 'Falta de energia' };

const progresso = (loaded: number): HttpUploadProgressEvent => ({
  type: HttpEventType.UploadProgress,
  loaded,
  total: 100,
});

describe('prazo sem resposta do servidor', () => {
  let ambiente: AmbienteHttp;
  let recebidos: HttpEvent<unknown>[];

  beforeEach(() => {
    vi.useFakeTimers();
    ambiente = prepararAmbienteHttp();
    recebidos = [];
  });

  afterEach(() => {
    ambiente.controller.verify();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  function pedir(metodo: string): TestRequest {
    ambiente.http
      .request(metodo, URL, { body: CORPO, observe: 'events', reportProgress: true })
      .subscribe((evento) => recebidos.push(evento));
    return ambiente.controller.expectOne(URL);
  }

  function resultado(): ApiResult<unknown> | undefined {
    const resposta = recebidos.find((evento) => evento instanceof HttpResponse);
    return resposta?.body as ApiResult<unknown> | undefined;
  }

  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])(
    'o envio por %s sem nenhum sinal vence aos 60 segundos como falta de resposta',
    (metodo) => {
      const pedido = pedir(metodo);

      vi.advanceTimersByTime(PRAZO - 1);
      expect(resultado()).toBeUndefined();
      vi.advanceTimersByTime(1);

      const falha = resultado() as ApiFailure;
      expect(falha.problem.code).toBe(CLIENT_PROBLEM_CODES.NETWORK_ERROR);
      expect(falha.status).toBe(0);
      expect(pedido.cancelled).toBe(true);
    },
  );

  it('o evento de que o pedido foi enviado não conta como resposta', () => {
    pedir('POST');
    expect(recebidos.map((evento) => evento.type)).toEqual([HttpEventType.Sent]);

    vi.advanceTimersByTime(PRAZO);

    expect((resultado() as ApiFailure | undefined)?.status).toBe(0);
  });

  it.each(['GET', 'HEAD'])(
    'a leitura por %s que passa de 60 segundos não é interrompida e a resposta é aceita',
    (metodo) => {
      const pedido = pedir(metodo);

      vi.advanceTimersByTime(10 * PRAZO);
      expect(resultado()).toBeUndefined();
      expect(pedido.cancelled).toBe(false);
      pedido.flush({ numero: 1 });

      expect(resultado()).toMatchObject({ ok: true, data: { numero: 1 } });
    },
  );

  it('cada avanço do envio reinicia o prazo, que vence quando o envio para', () => {
    const pedido = pedir('POST');
    for (const enviado of [30, 60, 90]) {
      vi.advanceTimersByTime(PRAZO - SEGUNDO);
      pedido.event(progresso(enviado));
    }
    expect(resultado()).toBeUndefined();

    vi.advanceTimersByTime(PRAZO);

    expect((resultado() as ApiFailure | undefined)?.status).toBe(0);
  });

  it('a resposta aos 59 segundos é aceita e nada mais acontece depois', () => {
    const pedido = pedir('POST');
    vi.advanceTimersByTime(59 * SEGUNDO);
    pedido.flush({ numero: 1 }, { status: 201, statusText: 'Created' });
    const ateAResposta = recebidos.length;

    vi.advanceTimersByTime(2 * PRAZO);

    expect(resultado()).toMatchObject({ ok: true, status: 201 });
    expect(recebidos).toHaveLength(ateAResposta);
  });

  it('a resposta que chega depois do prazo é ignorada, sem erro no console', () => {
    const erroNoConsole = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const servidor = new Subject<HttpEvent<unknown>>();
    const pedido = new HttpRequest('POST', URL, CORPO);
    TestBed.runInInjectionContext(() =>
      apiResultInterceptor(pedido, () => servidor).subscribe((evento) => recebidos.push(evento)),
    );
    vi.advanceTimersByTime(PRAZO);
    const falha = resultado();

    servidor.next(new HttpResponse({ status: 201, body: { numero: 1 } }));
    servidor.complete();
    vi.advanceTimersByTime(PRAZO);

    expect(falha?.ok).toBe(false);
    expect(recebidos).toHaveLength(1);
    expect(resultado()).toBe(falha);
    expect(erroNoConsole).not.toHaveBeenCalled();
  });

  it('o comando sem resposta libera a tela, fica incerto e se repete com a mesma chave e o mesmo corpo', async () => {
    const envio = new EnvioDoComando();
    const enviar = () =>
      envio.enviar(CORPO, (context) =>
        ambiente.http.post<ApiResult<unknown>>(URL, CORPO, { context }),
      );
    const primeira = enviar();
    const primeiro = ambiente.controller.expectOne(URL).request;
    expect(envio.enviando()).toBe(true);

    await vi.advanceTimersByTimeAsync(PRAZO);

    expect([envio.enviando(), envio.incerta()]).toEqual([false, true]);
    expect(await primeira).toBe(false);
    const segunda = enviar();
    const repetido = ambiente.controller.expectOne((pedido) => pedido !== primeiro);
    expect(repetido.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(repetido.request.headers.get('Idempotency-Key')).toBe(
      primeiro.headers.get('Idempotency-Key'),
    );
    expect(repetido.request.body).toEqual(primeiro.body);
    repetido.flush({});
    expect(await segunda).toBe(true);
  });
});

describe('ehMetodoDeEnvio', () => {
  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])('trata %s como envio', (metodo) => {
    expect(ehMetodoDeEnvio(metodo)).toBe(true);
  });

  it.each(['GET', 'HEAD'])('a leitura por %s não é envio', (metodo) => {
    expect(ehMetodoDeEnvio(metodo)).toBe(false);
  });
});
