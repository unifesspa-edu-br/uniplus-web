import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  type PublicarProcessoSeletivoRequest,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { GravacaoDoProcesso } from '../wizard/shared/gravacao/gravacao-do-processo';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';

const endereco = 'http://localhost/api/selecao/rascunhos-de-processos-seletivos/exemplo/publicacao';
const pedido = {} as PublicarProcessoSeletivoRequest;

function montar() {
  const divergente = signal(false);
  const etag = signal('"7"');
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: SELECAO_BASE_PATH, useValue: 'http://localhost' },
      {
        provide: RascunhoAbertoService,
        useValue: {
          estado: () => ({ tipo: 'aberto', etag: etag() }),
          revisaoDivergente: divergente,
        },
      },
      GravacaoDoProcesso,
      OperacoesDePublicacaoDoRascunho,
    ],
  });
  const operacoes = TestBed.inject(OperacoesDePublicacaoDoRascunho);
  const gravacao = TestBed.inject(GravacaoDoProcesso);
  const http = TestBed.inject(HttpTestingController);
  const publicar = (corpo = pedido) =>
    gravacao.gravar('publicacao', corpo, (contexto) =>
      operacoes.publicar('exemplo', corpo, contexto),
    );
  return { http, publicar, divergente, operacoes, etag };
}

describe('contrato da publicação do rascunho', () => {
  it.each([201, 204])('envia ETag e chave ao receber %s', async (status) => {
    const { http, publicar } = montar();
    const resultado = publicar();
    const requisicao = http.expectOne(endereco);
    expect(requisicao.request.headers.get('If-Match')).toBe('"7"');
    expect(requisicao.request.headers.get('Idempotency-Key')).toBeTruthy();
    requisicao.flush(status === 201 ? { id: '00000000-0000-4000-8000-000000000001' } : null, {
      status,
      statusText: 'Sucesso',
    });
    expect((await resultado).ok).toBe(true);
    expect(
      http.match((requisicao) => requisicao.url.includes('/processos-seletivos/exemplo')),
    ).toHaveLength(0);
    http.verify();
  });
  it('mantém a chave depois de uma resposta incerta', async () => {
    const { http, publicar } = montar();
    const primeira = publicar();
    const requisicao = http.expectOne(endereco);
    const chave = requisicao.request.headers.get('Idempotency-Key');
    const etag = requisicao.request.headers.get('If-Match');
    const corpo = requisicao.request.body;
    requisicao.flush(
      { type: 'about:blank', title: 'Indisponível', code: 'ERRO', status: 503, traceId: '' },
      {
        status: 503,
        statusText: 'Indisponível',
        headers: new HttpHeaders({ 'Content-Type': 'application/problem+json' }),
      },
    );
    expect((await primeira).ok).toBe(false);
    const segunda = publicar();
    const repeticao = http.expectOne(endereco);
    expect(repeticao.request.headers.get('Idempotency-Key')).toBe(chave);
    expect(repeticao.request.headers.get('If-Match')).toBe(etag);
    expect(repeticao.request.body).toEqual(corpo);
    repeticao.flush(null, { status: 204, statusText: 'Sucesso' });
    expect((await segunda).ok).toBe(true);
    http.verify();
  });
  it('repete a intenção original mesmo com revisão e corpo alterados', async () => {
    const { http, publicar, divergente, etag } = montar();
    const corpo = { documentoEditalId: 'primeiro' } as PublicarProcessoSeletivoRequest;
    const primeira = publicar(corpo);
    const requisicao = http.expectOne(endereco);
    const chave = requisicao.request.headers.get('Idempotency-Key');
    requisicao.flush({ title: 'Indisponível', status: 503 }, { status: 503, statusText: 'Falha' });
    await primeira;
    divergente.set(true);
    etag.set('"8"');
    const segunda = publicar({ documentoEditalId: 'outro' } as PublicarProcessoSeletivoRequest);
    const repeticao = http.expectOne(endereco);
    expect(repeticao.request.headers.get('Idempotency-Key')).toBe(chave);
    expect(repeticao.request.headers.get('If-Match')).toBe('"7"');
    expect(repeticao.request.body).toEqual(corpo);
    repeticao.flush(null, { status: 412, statusText: 'Mudou' });
    await segunda;
    http.verify();
  });
  it('não envia outro POST depois de aceitar a publicação', async () => {
    const { http, publicar, operacoes } = montar();
    const primeira = publicar();
    http.expectOne(endereco).flush(null, { status: 204, statusText: 'Sucesso' });
    expect((await primeira).ok).toBe(true);
    expect(operacoes.envioAceito()).toBe(true);
    expect((await publicar()).ok).toBe(false);
    http.expectNone(endereco);
    http.verify();
  });
  it('esquece o envio pendente ao trocar de rascunho', async () => {
    const { http, publicar, operacoes } = montar();
    const primeira = publicar();
    const requisicao = http.expectOne(endereco);
    const chave = requisicao.request.headers.get('Idempotency-Key');
    requisicao.flush({ title: 'Indisponível', status: 503 }, { status: 503, statusText: 'Falha' });
    await primeira;
    operacoes.limparPublicacao();
    expect(operacoes.pedidoPendente()).toBeUndefined();
    expect(operacoes.envioAceito()).toBe(false);
    const segunda = publicar({ documentoEditalId: 'outro' } as PublicarProcessoSeletivoRequest);
    const proxima = http.expectOne(endereco);
    expect(proxima.request.headers.get('Idempotency-Key')).not.toBe(chave);
    proxima.flush(null, { status: 204, statusText: 'Sucesso' });
    await segunda;
    http.verify();
  });
  it('preserva a chave após conflito de processamento na repetição', async () => {
    const { http, publicar } = montar();
    const primeira = publicar();
    const requisicao = http.expectOne(endereco);
    const chave = requisicao.request.headers.get('Idempotency-Key');
    requisicao.flush(
      { type: 'about:blank', title: 'Indisponível', code: 'ERRO', status: 503, traceId: '' },
      {
        status: 503,
        statusText: 'Indisponível',
        headers: new HttpHeaders({ 'Content-Type': 'application/problem+json' }),
      },
    );
    await primeira;
    const segunda = publicar();
    const repeticao = http.expectOne(endereco);
    expect(repeticao.request.headers.get('Idempotency-Key')).toBe(chave);
    repeticao.flush(
      {
        type: 'about:blank',
        title: 'Em processamento',
        code: 'uniplus.idempotency.processing_conflict',
        status: 409,
        traceId: '',
      },
      {
        status: 409,
        statusText: 'Conflito',
        headers: new HttpHeaders({ 'Content-Type': 'application/problem+json' }),
      },
    );
    await segunda;
    const terceira = publicar();
    const proxima = http.expectOne(endereco);
    expect(proxima.request.headers.get('Idempotency-Key')).toBe(chave);
    proxima.flush(null, { status: 204, statusText: 'Sucesso' });
    await terceira;
    http.verify();
  });
  it('bloqueia nova publicação depois de uma resposta 412', async () => {
    const { http, publicar, divergente } = montar();
    const primeira = publicar();
    http
      .expectOne(endereco)
      .flush(
        { type: 'about:blank', title: 'Mudou', code: 'REVISAO', status: 412, traceId: '' },
        { status: 412, statusText: 'Precondition Failed' },
      );
    expect((await primeira).ok).toBe(false);
    expect(divergente()).toBe(true);
    expect((await publicar()).ok).toBe(false);
    http.expectNone(endereco);
    http.verify();
  });
  it.each([409, 422])('preserva a resposta %s com todas as causas', async (status) => {
    const { http, publicar, operacoes } = montar();
    const resultado = publicar();
    const problema = {
      type: 'https://exemplo.test/problema',
      title: 'Publicação recusada',
      code:
        status === 409 ? 'uniplus.selecao.rascunho_de_processo_seletivo.ja_publicado' : 'RECUSADA',
      status,
      traceId: '',
      errors:
        status === 422
          ? [
              { field: '/primeiro', code: 'UM', message: 'Primeira causa' },
              { field: '/segundo', code: 'DOIS', message: 'Segunda causa' },
            ]
          : [],
    };
    http.expectOne(endereco).flush(problema, {
      status,
      statusText: 'Recusado',
      headers: new HttpHeaders({ 'Content-Type': 'application/problem+json' }),
    });
    expect((await resultado).ok).toBe(false);
    expect(operacoes.falhaDaPublicacao()?.errors ?? []).toEqual(problema.errors);
    http.expectNone((requisicao) => requisicao.url.includes('/processos-seletivos/exemplo'));
    http.verify();
  });
});
