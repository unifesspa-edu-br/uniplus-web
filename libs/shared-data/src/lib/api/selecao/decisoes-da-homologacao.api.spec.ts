import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor, isApiOk } from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DecisoesDaHomologacaoApi } from './decisoes-da-homologacao.api';
import { ResultadoDaDecisaoDaHomologacaoCodigo } from './schema';
import { SELECAO_BASE_PATH } from './tokens';

describe('DecisoesDaHomologacaoApi', () => {
  let api: DecisoesDaHomologacaoApi;
  let controller: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: 'http://localhost:5000' },
      ],
    });
    api = TestBed.inject(DecisoesDaHomologacaoApi);
    controller = TestBed.inject(HttpTestingController);
  });
  afterEach(() => controller.verify());
  it('envia o pedido na rota da fase com o contexto e segmentos codificados', async () => {
    const pedido = {
      resultado: ResultadoDaDecisaoDaHomologacaoCodigo.INDEFERIDA,
      motivoId: 'motivo',
      inscricaoIds: ['inscricao'],
      textoComplementar: 'texto',
    };
    const contexto = withIdempotencyKey('chave-parecer');
    const resposta = firstValueFrom(
      api.decidir(
        { processoId: 'processo/1', faseId: 'fase 1', bancaId: 'banca/1' },
        pedido,
        contexto,
      ),
    );
    const req = controller.expectOne(
      'http://localhost:5000/api/selecao/processos-seletivos/processo%2F1/fases/fase%201/bancas/banca%2F1/decisoes-da-homologacao',
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(pedido);
    expect(req.request.context).toBe(contexto);
    expect(req.request.headers.get('Idempotency-Key')).toBe('chave-parecer');
    expect(req.request.headers.get('Accept')).toBe('application/json');
    req.flush({ quantidadeDeDecisoes: 1, decididoEm: '2026-12-18T14:00:00Z' });
    expect(isApiOk(await resposta)).toBe(true);
  });
});
