import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  VENDOR_MIME_TOKEN,
  apiResultInterceptor,
  buildVendorMimeAccept,
  isApiOk,
} from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { SentidoDoMotivoCodigo } from './schema';
import { SELECAO_BASE_PATH } from './tokens';
import { VotacaoDaBancaApi } from './votacao-da-banca.api';
import type { PedidoDeVotoDto } from './votacao-da-banca.contrato';
import { votacaoDaBancaRequest } from './votacao-da-banca.request';

const LOCAL = { processoId: 'p', faseId: 'f', etapaId: 'e', bancaId: 'b' };
const CADASTRO = '/api/selecao/processos-seletivos/p/fases/f/etapas/e/bancas/b/avaliacoes/a1';
const DO_CADASTRO = { local: LOCAL, avaliacaoId: 'a1' };
const CHAVE = 'chave-de-idempotencia-0001';

describe('leitura da votação', () => {
  it('pede a rota do cadastro com o tipo de conteúdo próprio', () => {
    const pedido = votacaoDaBancaRequest('', LOCAL, 'a1');

    expect(pedido.url).toBe(`${CADASTRO}/votacao`);
    expect(pedido.context?.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'votacao-da-avaliacao',
      version: 1,
    });
    expect(pedido.context?.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
  });
});

describe('VotacaoDaBancaApi', () => {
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

  function responder(rota: string, recurso: string, corpo: unknown) {
    const pedido = http.expectOne(`${CADASTRO}/${rota}`);
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toEqual(corpo);
    expect(pedido.request.headers.get('Idempotency-Key')).toBe(CHAVE);
    expect(pedido.request.headers.get('Accept')).toBe(buildVendorMimeAccept(recurso, 1));
    pedido.flush({}, { status: 201, statusText: 'Created' });
    return pedido.request;
  }

  it('registra o voto com a versão vista do cadastro', async () => {
    const api = TestBed.inject(VotacaoDaBancaApi);
    const voto: PedidoDeVotoDto = {
      numeroDaVotacao: 1,
      sentido: SentidoDoMotivoCodigo.FAVORAVEL,
      marcacoes: [],
      observacao: 'Conferido.',
    };
    const comando = { ...DO_CADASTRO, etag: '"7"', pedido: voto };
    const resposta = firstValueFrom(api.votar(comando, withIdempotencyKey(CHAVE)));

    const enviado = responder('votos', 'voto-da-avaliacao', voto);

    expect(enviado.headers.get('If-Match')).toBe('"7"');
    expect(isApiOk(await resposta)).toBe(true);
  });

  it('encerra a votação sem levar a versão do cadastro', async () => {
    const api = TestBed.inject(VotacaoDaBancaApi);
    const comando = { ...DO_CADASTRO, pedido: { numeroDaVotacao: 2 } };
    const resposta = firstValueFrom(api.encerrar(comando, withIdempotencyKey(CHAVE)));

    const enviado = responder('encerramentos', 'encerramento-da-votacao', comando.pedido);

    expect(enviado.headers.has('If-Match')).toBe(false);
    expect(isApiOk(await resposta)).toBe(true);
  });

  it('registra o parecer final com a versão vista do cadastro', async () => {
    const api = TestBed.inject(VotacaoDaBancaApi);
    const parecer = { numeroDaVotacao: 1, motivoId: 'm', fundamentacao: 'f', itensDoEdital: [] };
    const comando = { ...DO_CADASTRO, etag: '"7"', pedido: parecer };
    const resposta = firstValueFrom(api.registrarParecer(comando, withIdempotencyKey(CHAVE)));

    const enviado = responder('pareceres-da-votacao', 'parecer-da-votacao', parecer);

    expect(enviado.headers.get('If-Match')).toBe('"7"');
    expect(isApiOk(await resposta)).toBe(true);
  });
});
