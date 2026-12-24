import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Observable, firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { ListasDeConferenciaApi } from './listas-de-conferencia.api';
import { CONFIGURACAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';
const ADMIN = `${BASE}/api/configuracao/admin/listas-de-conferencia`;
const ID = '01960000-0000-7000-0000-0000000000a1';

describe('ListasDeConferenciaApi', () => {
  let api: ListasDeConferenciaApi;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(ListasDeConferenciaApi);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  const escritas: readonly [string, () => Observable<unknown>, string, string][] = [
    ['atualizar', () => api.atualizar(ID, {} as never), 'PUT', `${ADMIN}/${ID}`],
    ['desativar', () => api.desativar(ID), 'DELETE', `${ADMIN}/${ID}`],
    ['ativar', () => api.ativar(ID), 'POST', `${ADMIN}/${ID}/ativacao`],
  ];

  it.each(escritas)('%s() não leva Idempotency-Key', async (_nome, chamar, metodo, url) => {
    const promessa = firstValueFrom(chamar());
    const req = controller.expectOne(url);
    expect(req.request.method).toBe(metodo);
    expect(req.request.headers.has('Idempotency-Key')).toBe(false);
    req.flush(null, { status: 204, statusText: 'No Content' });
    await promessa;
  });

  it('criar() envia a Idempotency-Key', async () => {
    const promessa = firstValueFrom(api.criar({} as never, withIdempotencyKey('k')));
    const req = controller.expectOne(ADMIN);
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Idempotency-Key')).toBe('k');
    req.flush('novo', { status: 201, statusText: 'Created' });
    await promessa;
  });
});
