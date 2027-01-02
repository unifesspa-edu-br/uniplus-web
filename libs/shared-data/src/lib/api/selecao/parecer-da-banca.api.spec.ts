import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiResultInterceptor, buildVendorMimeAccept } from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { ParecerDaBancaApi } from './parecer-da-banca.api';
import { SELECAO_BASE_PATH } from './tokens';

const LOCAL = { processoId: 'p', faseId: 'f', etapaId: 'e', bancaId: 'b' };
const CADASTRO = '/api/selecao/processos-seletivos/p/fases/f/etapas/e/bancas/b/avaliacoes/a1';
const PEDIDO = { motivoFavoravelId: null, textoDoAceite: null, itens: [], marcacoes: [] };
const CHAVE = 'chave-de-idempotencia-0001';

describe('ParecerDaBancaApi', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function conferir(rota: string, recurso: string, corpo: unknown): void {
    const pedido = http.expectOne(`${CADASTRO}/${rota}`);
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toEqual(corpo);
    expect(pedido.request.headers.get('If-Match')).toBe('"7"');
    expect(pedido.request.headers.get('Idempotency-Key')).toBe(CHAVE);
    expect(pedido.request.headers.get('Accept')).toBe(buildVendorMimeAccept(recurso, 1));
    pedido.flush({}, { status: 201, statusText: 'Created' });
  }

  it('registra o parecer com a versão vista, a chave do envio e o tipo de conteúdo', async () => {
    const api = TestBed.inject(ParecerDaBancaApi);
    const comando = { local: LOCAL, avaliacaoId: 'a1', etag: '"7"', pedido: PEDIDO };
    const resposta = firstValueFrom(api.registrar(comando, withIdempotencyKey(CHAVE)));

    conferir('pareceres', 'parecer-da-banca', PEDIDO);

    expect((await resposta).ok).toBe(true);
  });

  it('devolve o cadastro com a versão vista, a chave do envio e o tipo de conteúdo', async () => {
    const api = TestBed.inject(ParecerDaBancaApi);
    const pedido = { justificativa: 'Conferir a renda.' };
    const comando = { local: LOCAL, avaliacaoId: 'a1', etag: '"7"', pedido };
    const resposta = firstValueFrom(api.devolver(comando, withIdempotencyKey(CHAVE)));

    conferir('devolucoes', 'devolucao-da-avaliacao', comando.pedido);

    expect((await resposta).ok).toBe(true);
  });

  it('devolve a pré-análise pelo endereço dela, com a versão do item e a chave do envio', async () => {
    const api = TestBed.inject(ParecerDaBancaApi);
    const pedido = { justificativa: 'Conferir a renda.' };
    const comando = { local: LOCAL, avaliacaoId: 'a1', preAnaliseId: 'pa/1', etag: '"7"', pedido };
    const resposta = firstValueFrom(api.devolverPreAnalise(comando, withIdempotencyKey(CHAVE)));

    conferir('pre-analises/pa%2F1/devolucoes', 'devolucao-da-pre-analise', comando.pedido);

    expect((await resposta).ok).toBe(true);
  });
});
