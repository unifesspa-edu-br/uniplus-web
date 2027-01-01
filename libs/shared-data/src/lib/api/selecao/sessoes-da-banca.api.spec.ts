import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { IDEMPOTENCY_KEY_TOKEN, withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import {
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  VENDOR_MIME_TOKEN,
  apiResultInterceptor,
} from '@uniplus/shared-core/http';
import { SessoesDaBancaApi } from './sessoes-da-banca.api';
import { SituacaoDaPresencaCodigo } from './schema';
import { SELECAO_BASE_PATH } from './tokens';

const LOCAL = { processoId: 'p', faseId: 'f', etapaId: 'e', bancaId: 'b' };
const BANCA = '/api/selecao/processos-seletivos/p/fases/f/etapas/e/bancas/b';

describe('cliente das sessões da banca', () => {
  let api: SessoesDaBancaApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    api = TestBed.inject(SessoesDaBancaApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('pede os endereços das salas pela rota da sessão, com o tipo de conteúdo próprio', () => {
    api.links(LOCAL, 's1').subscribe();

    const { request } = http.expectOne(`${BANCA}/sessoes/s1/links`);

    expect(request.method).toBe('GET');
    expect(request.context.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'links-da-sessao-da-banca',
      version: 1,
    });
    expect(request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
  });

  it('agenda pela rota da banca, com a chave de idempotência e sem If-Match', () => {
    const pedido = { chamadaId: 'c1', inicio: 'i', termino: 't', local: null, participantes: [] };

    api.agendar(LOCAL, pedido, withIdempotencyKey('chave')).subscribe();

    const { request } = http.expectOne(`${BANCA}/sessoes`);
    expect([request.method, request.body]).toEqual(['POST', pedido]);
    expect(request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe('chave');
    expect(request.context.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'sessao-da-banca-gravada',
      version: 1,
    });
    expect(request.headers.has('If-Match')).toBe(false);
  });

  it('inclui pessoas pela rota da sessão, com a versão lida no If-Match', () => {
    const sessao = { id: 's1', versaoDaSessao: 3 };

    api.incluir(LOCAL, sessao, { participantes: [] }, withIdempotencyKey('chave')).subscribe();

    const { request } = http.expectOne(`${BANCA}/sessoes/s1/participantes`);
    expect(request.headers.get('If-Match')).toBe('"3"');
    expect(request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe('chave');
  });

  it('altera pela rota da sessão, com a versão lida no If-Match', () => {
    const sessao = { id: 's1', versaoDaSessao: 4 };
    const pedido = { inicio: 'i', termino: 't', local: null };

    api.alterar(LOCAL, sessao, pedido, withIdempotencyKey('chave')).subscribe();

    const { request } = http.expectOne(`${BANCA}/sessoes/s1/alteracoes`);
    expect([request.method, request.body, request.headers.get('If-Match')]).toEqual([
      'POST',
      pedido,
      '"4"',
    ]);
  });

  it('registra presenças na sessão com a versão e a chave do pedido', () => {
    const sessao = { id: 's1', versaoDaSessao: 5 };
    const pedido = {
      registros: [
        { participacaoId: 'p1', situacao: SituacaoDaPresencaCodigo.FALTA, motivoId: 'm1' },
      ],
      justificativaDaCorrecao: 'Correção do registro',
    };
    let resultado: unknown;
    let etag: string | null = null;

    api
      .registrarPresencas(LOCAL, sessao, pedido, withIdempotencyKey('chave'))
      .subscribe((valor) => {
        resultado = valor;
        etag = valor.headers.get('ETag');
      });

    const requisicao = http.expectOne(`${BANCA}/sessoes/s1/presencas`);
    expect(requisicao.request.method).toBe('POST');
    expect(requisicao.request.body).toEqual(pedido);
    expect(requisicao.request.headers.get('If-Match')).toBe('"5"');
    expect(requisicao.request.headers.get('Idempotency-Key')).toBe('chave');
    expect(requisicao.request.headers.get('Accept')).toBe(
      'application/vnd.uniplus.sessao-da-banca-gravada.v1+json',
    );
    requisicao.flush(
      { id: 's1', versaoDaSessao: 6 },
      { status: 201, statusText: 'Created', headers: { ETag: '"6"' } },
    );
    expect(resultado).toEqual({
      ok: true,
      data: { id: 's1', versaoDaSessao: 6 },
      status: 201,
      headers: expect.objectContaining({}),
    });
    expect(etag).toBe('"6"');
  });

  it('registra faltas na chamada com a chave e sem If-Match', () => {
    const pedido = { sessoes: [] };
    api.registrarFaltas(LOCAL, 'c1', pedido, withIdempotencyKey('chave')).subscribe();
    const { request } = http.expectOne(`${BANCA}/chamadas/c1/presencas`);
    expect([request.method, request.body]).toEqual(['POST', pedido]);
    expect(request.headers.get('Idempotency-Key')).toBe('chave');
    expect(request.headers.has('If-Match')).toBe(false);
    expect(request.headers.get('Accept')).toBe(
      'application/vnd.uniplus.sessao-da-banca-gravada.v1+json',
    );
  });
});
