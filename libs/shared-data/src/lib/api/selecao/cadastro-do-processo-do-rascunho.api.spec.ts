import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { expect, it } from 'vitest';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { RascunhosDeProcessosSeletivosApi } from './rascunhos-de-processos-seletivos.api';
import { SELECAO_BASE_PATH } from './tokens';

it('cadastra o processo com a revisão e a chave, sem corpo', async () => {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: SELECAO_BASE_PATH, useValue: 'http://localhost:5000' },
    ],
  });
  const api = TestBed.inject(RascunhosDeProcessosSeletivosApi);
  const controle = TestBed.inject(HttpTestingController);
  const resposta = firstValueFrom(api.cadastrarProcesso('id', '"2"', withIdempotencyKey('chave')));
  const pedido = controle.expectOne(
    'http://localhost:5000/api/selecao/rascunhos-de-processos-seletivos/id/cadastro',
  );
  expect(pedido.request.method).toBe('POST');
  expect(pedido.request.body).toBeNull();
  expect(pedido.request.headers.get('If-Match')).toBe('"2"');
  expect(pedido.request.headers.get('Accept')).toBe('application/json');
  expect(pedido.request.headers.get('Idempotency-Key')).toBe('chave');
  pedido.flush({ id: 'processo' }, { status: 201, statusText: 'Created' });
  expect((await resposta).ok).toBe(true);
  controle.verify();
});
