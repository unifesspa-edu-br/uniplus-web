import { HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  apiResultInterceptor,
} from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { firstValueFrom } from 'rxjs';
import { ConfirmacoesDaImportacaoDasNotasApi } from './confirmacoes-da-importacao-das-notas.api';
import { SELECAO_BASE_PATH } from './tokens';

describe('ConfirmacoesDaImportacaoDasNotasApi', () => {
  it('confirma sem corpo, com a chave de quem chama e a recusa de permissão na tela', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: 'http://api' },
      ],
    });
    const api = TestBed.inject(ConfirmacoesDaImportacaoDasNotasApi);
    const etapa = { processoSeletivoId: 'p', etapaId: 'e' };
    const resposta = firstValueFrom(
      api.confirmar(etapa, new HttpContext().set(IDEMPOTENCY_KEY_TOKEN, 'chave-1')),
    );

    const pedido = TestBed.inject(HttpTestingController).expectOne(
      'http://api/api/selecao/processos-seletivos/p/etapas/e/confirmacoes-da-importacao-das-notas',
    );
    pedido.flush(
      { id: 'c', confirmadaEm: '2027-01-21T18:00:00Z' },
      { status: 201, statusText: 'Created' },
    );

    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toBeNull();
    expect(pedido.request.headers.get('Idempotency-Key')).toBe('chave-1');
    expect(pedido.request.headers.get('Accept')).toContain(
      'confirmacao-da-importacao-das-notas.v1',
    );
    expect(pedido.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
    expect((await resposta).status).toBe(201);
  });
});
