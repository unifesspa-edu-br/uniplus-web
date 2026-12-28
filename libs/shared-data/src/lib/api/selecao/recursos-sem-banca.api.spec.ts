import { HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  VENDOR_MIME_TOKEN,
  apiResultInterceptor,
  isApiOk,
} from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN, withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { RecursosSemBancaApi } from './recursos-sem-banca.api';
import { recursosSemBancaRequest } from './recursos-sem-banca.request';
import { SELECAO_BASE_PATH } from './tokens';

const LOCAL = { processoId: 'p', faseId: 'f' };
const ROTA = '/api/selecao/processos-seletivos/p/fases/f/recursos-sem-banca';

describe('recursos que aguardam banca', () => {
  it('a lista pede a rota da fase, o tipo de conteúdo próprio e o total', () => {
    const pedido = recursosSemBancaRequest('', LOCAL, { limit: 20 });

    expect(pedido.url).toBe(ROTA);
    expect(pedido.params?.toString()).toBe('limit=20&include_total=true');
    expect(pedido.context?.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'recurso-sem-banca',
      version: 1,
    });
    expect(pedido.context?.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
  });

  it('o encaminhamento não tem corpo e leva a chave do envio', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    const contexto: HttpContext = withIdempotencyKey('chave-1');
    const resposta = firstValueFrom(
      TestBed.inject(RecursosSemBancaApi).encaminhar('p', 'r1', contexto),
    );

    const pedido = TestBed.inject(HttpTestingController).expectOne(
      '/api/selecao/processos-seletivos/p/julgamentos-de-recurso/r1/encaminhamentos',
    );
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toBeNull();
    expect(pedido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe('chave-1');
    pedido.flush(null, { status: 204, statusText: 'No Content' });

    expect(isApiOk(await resposta)).toBe(true);
  });

  it('a indicação envia a banca e a chave do envio', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    const resposta = firstValueFrom(
      TestBed.inject(RecursosSemBancaApi).indicarBanca(
        'p',
        'r1',
        'b1',
        withIdempotencyKey('chave-2'),
      ),
    );
    const pedido = TestBed.inject(HttpTestingController).expectOne(
      '/api/selecao/processos-seletivos/p/julgamentos-de-recurso/r1/indicacoes-de-banca',
    );
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toEqual({ bancaId: 'b1' });
    expect(pedido.request.headers.get('Idempotency-Key')).toBe('chave-2');
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    expect(isApiOk(await resposta)).toBe(true);
  });
});
