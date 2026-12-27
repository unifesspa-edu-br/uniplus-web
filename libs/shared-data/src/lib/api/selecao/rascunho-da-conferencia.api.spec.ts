import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import {
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  apiResultInterceptor,
} from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { RascunhoDaConferenciaApi } from './rascunho-da-conferencia.api';
import { SELECAO_BASE_PATH } from './tokens';

const LOCAL = { processoId: 'p', faseId: 'f', etapaId: 'e', bancaId: 'b' };
const URL =
  '/api/selecao/processos-seletivos/p/fases/f/etapas/e/bancas/b/avaliacoes/a1/rascunho-da-conferencia';

describe('gravação das marcações da lista de conferência', () => {
  it('manda PATCH com a versão do cadastro, sem chave de idempotência', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const corpo = { marcacoes: [{ chave: 'c1', resposta: null }] };
    const resposta = firstValueFrom(
      TestBed.inject(RascunhoDaConferenciaApi).gravar(LOCAL, {
        avaliacaoId: 'a1',
        etag: '"7"',
        pedido: corpo,
      }),
    );

    const pedido = http.expectOne(URL);
    expect(pedido.request.method).toBe('PATCH');
    expect(pedido.request.body).toEqual(corpo);
    expect(pedido.request.headers.get('If-Match')).toBe('"7"');
    expect(pedido.request.headers.get('Accept')).toBe(
      'application/vnd.uniplus.rascunho-da-conferencia.v1+json',
    );
    expect(pedido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeNull();
    expect(pedido.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
    pedido.flush({
      versaoDasMarcacoes: 'v1',
      gravadoEm: '2027-02-01T12:00:00Z',
      itensSemMarcacao: [],
    });
    expect((await resposta).ok).toBe(true);
    http.verify();
  });
});
