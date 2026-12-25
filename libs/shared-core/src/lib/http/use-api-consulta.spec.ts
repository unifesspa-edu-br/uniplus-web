import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { ApiResult } from './api-result';
import { apiResultInterceptor } from './api-result.interceptor';
import { useApiConsulta, type UseApiConsultaRef } from './use-api-resource';

const ROTA = '/api/consulta';

describe('useApiConsulta', () => {
  let http: HttpTestingController;
  const termo = signal<string | null>('ana');
  const propagar = async (): Promise<void> => {
    TestBed.tick();
    await Promise.resolve();
    TestBed.tick();
  };

  function consultar(): UseApiConsultaRef<string> {
    const cliente = TestBed.inject(HttpClient);
    return TestBed.runInInjectionContext(() =>
      useApiConsulta<string>(() => {
        const buscado = termo();
        return buscado === null
          ? undefined
          : cliente.post<ApiResult<string>>(ROTA, { termo: buscado });
      }),
    );
  }

  beforeEach(() => {
    termo.set('ana');
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('trocar o que se consulta cancela o pedido anterior', async () => {
    const leitura = consultar();
    await propagar();
    const primeiro = http.expectOne(ROTA);

    termo.set('bruno');
    await propagar();

    const segundo = http.expectOne(ROTA);
    expect(primeiro.cancelled).toBe(true);
    expect(segundo.request.body).toEqual({ termo: 'bruno' });
    segundo.flush('Bruno');
    await propagar();
    expect(leitura.data()).toBe('Bruno');
  });

  it('reler com a leitura em andamento a cancela e pede de novo', async () => {
    const leitura = consultar();
    await propagar();
    const primeiro = http.expectOne(ROTA);

    leitura.reler();
    await propagar();

    expect(primeiro.cancelled).toBe(true);
    http.expectOne(ROTA).flush('Ana');
  });

  it('a recusa da API vem em problem', async () => {
    const leitura = consultar();
    await propagar();

    http.expectOne(ROTA).flush(
      { code: 'uniplus.recusa', status: 422, title: 'Recusa', type: 'about:blank' },
      {
        status: 422,
        statusText: 'Recusa',
        headers: { 'content-type': 'application/problem+json' },
      },
    );
    await propagar();

    expect(leitura.problem()?.code).toBe('uniplus.recusa');
    expect(leitura.data()).toBeNull();
  });

  it('o erro fora do contrato não lança ao ser lido', async () => {
    const leitura = TestBed.runInInjectionContext(() =>
      useApiConsulta<string>(() => throwError(() => new Error('quebrou'))),
    );
    await propagar();

    expect(leitura.error()).toBeDefined();
    expect(leitura.value()).toBeUndefined();
    expect(leitura.problem()).toBeNull();
  });

  it('sem o que consultar, nada é enviado', async () => {
    termo.set(null);
    consultar();
    await propagar();

    http.expectNone(ROTA);
  });
});
