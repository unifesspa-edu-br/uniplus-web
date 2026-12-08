import {
  HttpContext,
  HttpHeaders,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { signal, type Signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  type PublicarProcessoSeletivoRequest,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { firstValueFrom } from 'rxjs';
import { GravacaoDoProcesso } from '../wizard/shared/gravacao/gravacao-do-processo';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';

const endereco = 'http://localhost/api/selecao/rascunhos-de-processos-seletivos/exemplo/publicacao';
const pedido = {} as PublicarProcessoSeletivoRequest;

function provedores(etag: Signal<string>, divergente: Signal<boolean>) {
  return [
    provideHttpClient(withInterceptors([apiResultInterceptor])),
    provideHttpClientTesting(),
    { provide: SELECAO_BASE_PATH, useValue: 'http://localhost' },
    {
      provide: RascunhoAbertoService,
      useValue: { estado: () => ({ tipo: 'aberto', etag: etag() }), revisaoDivergente: divergente },
    },
    GravacaoDoProcesso,
    OperacoesDePublicacaoDoRascunho,
  ];
}

function montar() {
  const divergente = signal(false);
  const etag = signal('"7"');
  TestBed.configureTestingModule({ providers: provedores(etag, divergente) });
  const operacoes = TestBed.inject(OperacoesDePublicacaoDoRascunho);
  const gravacao = TestBed.inject(GravacaoDoProcesso);
  const http = TestBed.inject(HttpTestingController);
  const publicar = (corpo = pedido) =>
    gravacao.gravar('publicacao', corpo, (contexto) =>
      operacoes.publicar('exemplo', corpo, contexto),
    );
  return { http, publicar, divergente, operacoes, etag };
}

function responderProblema(requisicao: TestRequest, status: number, code: string) {
  requisicao.flush(
    { title: 'Recusa', code, status },
    {
      status,
      statusText: 'Falha',
      headers: new HttpHeaders({ 'Content-Type': 'application/problem+json' }),
    },
  );
}

async function iniciarSemResposta(montagem: ReturnType<typeof montar>) {
  const primeiro = montagem.publicar();
  responderProblema(montagem.http.expectOne(endereco), 503, 'ERRO');
  await primeiro;
  const envio = montagem.operacoes.envio();
  if (envio.tipo !== 'sem-resposta') throw new Error('Envio deve estar sem resposta');
  return envio.pedido;
}

async function iniciarComFalha(montagem: ReturnType<typeof montar>) {
  const resultado = montagem.publicar();
  const requisicao = montagem.http.expectOne(endereco);
  const chave = requisicao.request.headers.get('Idempotency-Key');
  responderProblema(requisicao, 503, 'ERRO');
  await resultado;
  return chave;
}

async function iniciarComEsperaEsgotada(montagem: ReturnType<typeof montar>) {
  const resultado = montagem.publicar();
  const requisicao = montagem.http.expectOne(endereco);
  const chave = requisicao.request.headers.get('Idempotency-Key');
  responderProblema(requisicao, 503, 'uniplus.concorrencia.espera_esgotada');
  await resultado;
  return chave;
}

function respostaDaRecusa(status: number) {
  return {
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
}

async function repetirComConflito(montagem: ReturnType<typeof montar>, chave: string | null) {
  const envio = montagem.operacoes.envio();
  if (envio.tipo !== 'sem-resposta') throw new Error('Envio deve estar sem resposta');
  const resultado = montagem.publicar(envio.pedido);
  const requisicao = montagem.http.expectOne(endereco);
  expect(requisicao.request.headers.get('Idempotency-Key')).toBe(chave);
  responderProblema(requisicao, 409, 'uniplus.idempotency.processing_conflict');
  await resultado;
}

async function concluirRepeticao(montagem: ReturnType<typeof montar>, chave: string | null) {
  const envio = montagem.operacoes.envio();
  if (envio.tipo !== 'sem-resposta') throw new Error('Envio deve estar sem resposta');
  const resultado = montagem.publicar(envio.pedido);
  const requisicao = montagem.http.expectOne(endereco);
  expect(requisicao.request.headers.get('Idempotency-Key')).toBe(chave);
  requisicao.flush(null, { status: 204, statusText: 'Sucesso' });
  await resultado;
}

function responderSucesso(requisicao: TestRequest, status: number) {
  requisicao.flush(status === 201 ? { id: '00000000-0000-4000-8000-000000000001' } : null, {
    status,
    statusText: 'Sucesso',
  });
}

describe('contrato da publicação do rascunho', () => {
  it.each([201, 204])('envia ETag e chave ao receber %s', async (status) => {
    const { http, publicar } = montar();
    const resultado = publicar();
    const requisicao = http.expectOne(endereco);
    expect(requisicao.request.headers.get('If-Match')).toBe('"7"');
    expect(requisicao.request.headers.get('Idempotency-Key')).toBeTruthy();
    responderSucesso(requisicao, status);
    expect((await resultado).ok).toBe(true);
    expect(
      http.match((requisicao) => requisicao.url.includes('/processos-seletivos/exemplo')),
    ).toHaveLength(0);
    http.verify();
  });
  it('esquece o envio pendente ao trocar de rascunho', async () => {
    const montagem = montar();
    const { http, publicar, operacoes } = montagem;
    const chave = await iniciarComFalha(montagem);
    operacoes.esquecerEnvio();
    expect(operacoes.envio().tipo).toBe('nao-enviada');
    const segunda = publicar({ documentoEditalId: 'outro' } as PublicarProcessoSeletivoRequest);
    const proxima = http.expectOne(endereco);
    expect(proxima.request.headers.get('Idempotency-Key')).not.toBe(chave);
    proxima.flush(null, { status: 204, statusText: 'Sucesso' });
    await segunda;
    http.verify();
  });
  it('preserva a chave após conflito de processamento na repetição', async () => {
    const montagem = montar();
    const primeira = montagem.publicar();
    const requisicao = montagem.http.expectOne(endereco);
    const chave = requisicao.request.headers.get('Idempotency-Key');
    responderProblema(requisicao, 503, 'ERRO');
    await primeira;
    await repetirComConflito(montagem, chave);
    await concluirRepeticao(montagem, chave);
    montagem.http.verify();
  });
  it('bloqueia nova publicação depois de uma resposta 412', async () => {
    const { http, publicar, divergente, operacoes } = montar();
    const primeira = publicar();
    responderProblema(http.expectOne(endereco), 412, 'REVISAO');
    expect((await primeira).ok).toBe(false);
    expect(divergente()).toBe(true);
    const bloqueada = await firstValueFrom(
      operacoes.publicar('exemplo', pedido, new HttpContext()),
    );
    expect(bloqueada.ok).toBe(false);
    expect(bloqueada.status).toBe(412);
    http.expectNone(endereco);
    http.verify();
  });
  it.each([409, 422])('preserva a resposta %s com todas as causas', async (status) => {
    const { http, publicar, operacoes } = montar();
    const resultado = publicar();
    const problema = respostaDaRecusa(status);
    http.expectOne(endereco).flush(problema, {
      status,
      statusText: 'Recusado',
      headers: new HttpHeaders({ 'Content-Type': 'application/problem+json' }),
    });
    expect((await resultado).ok).toBe(false);
    expect(operacoes.problemaDaPublicacao()?.errors ?? []).toEqual(problema.errors);
    http.expectNone((requisicao) => requisicao.url.includes('/processos-seletivos/exemplo'));
    http.verify();
  });
});

describe('modelo de estados da publicação', () => {
  it.each([
    [409, 'uniplus.idempotency.processing_conflict', 'sem-resposta'],
    [500, 'ERRO', 'sem-resposta'],
    [503, 'ERRO', 'sem-resposta'],
    [403, 'ERRO', 'recusada'],
    [422, 'ERRO', 'recusada'],
  ])('classifica status %i e código %s', async (status, code, tipo) => {
    const { http, publicar, operacoes } = montar();
    const resultado = publicar();
    responderProblema(http.expectOne(endereco), status, code);
    await resultado;
    expect(operacoes.envio().tipo).toBe(tipo);
    expect(operacoes.aguardaConfirmacao()).toBe(tipo === 'sem-resposta');
    http.verify();
  });
  it('falha de rede fica sem resposta', async () => {
    const { http, publicar, operacoes } = montar();
    const resultado = publicar();
    http.expectOne(endereco).error(new ProgressEvent('error'));
    await resultado;
    expect(operacoes.envio().tipo).toBe('sem-resposta');
    http.verify();
  });
  it('espera esgotada permite outro envio com chave nova', async () => {
    const montagem = montar();
    const { http, publicar, operacoes } = montagem;
    const chave = await iniciarComEsperaEsgotada(montagem);
    expect(operacoes.envio().tipo).toBe('recusada');
    expect(operacoes.aguardaConfirmacao()).toBe(false);
    const segundo = publicar();
    const nova = http.expectOne(endereco);
    expect(nova.request.headers.get('Idempotency-Key')).not.toBe(chave);
    nova.flush(null, { status: 204, statusText: 'Sucesso' });
    await segundo;
    http.verify();
  });
  it.each([
    [412, 'REVISAO', 'recusada'],
    [503, 'uniplus.selecao.conferencia_endereco_geo.geo_indisponivel', 'recusada'],
  ])('repetição com status %i e código %s', async (status, code, esperado) => {
    const montagem = montar();
    const pedido = await iniciarSemResposta(montagem);
    const repeticao = montagem.publicar(pedido);
    expect(montagem.operacoes.envio().tipo).toBe('repetindo');
    responderProblema(montagem.http.expectOne(endereco), status, code);
    await repeticao;
    expect(montagem.operacoes.envio().tipo).toBe(esperado);
    montagem.http.verify();
  });
});
