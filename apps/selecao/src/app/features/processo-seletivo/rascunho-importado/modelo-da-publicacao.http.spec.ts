import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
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

describe('modelo de estados da publicação', () => {
  it.each([
    [409, 'uniplus.idempotency.processing_conflict', 'sem-resposta'],
    [500, 'ERRO', 'sem-resposta'],
    [503, 'ERRO', 'sem-resposta'],
    [403, 'ERRO', 'recusada'],
    [422, 'ERRO', 'recusada'],
    [503, 'uniplus.concorrencia.espera_esgotada', 'recusada'],
  ])('5, 6 e 7: classifica status %i e código %s', async (status, code, tipo) => {
    const { http, publicar, operacoes } = montar();
    const resultado = publicar();
    responderProblema(http.expectOne(endereco), status, code);
    await resultado;
    expect(operacoes.envio().tipo).toBe(tipo);
    expect(operacoes.aguardaConfirmacao()).toBe(tipo === 'sem-resposta');
    http.verify();
  });
  it('5: falha de rede fica sem resposta', async () => {
    const { http, publicar, operacoes } = montar();
    const resultado = publicar();
    http.expectOne(endereco).error(new ProgressEvent('error'));
    await resultado;
    expect(operacoes.envio().tipo).toBe('sem-resposta');
    http.verify();
  });
  it('7: espera esgotada permite outro envio com chave nova', async () => {
    const { http, publicar, operacoes } = montar();
    const primeiro = publicar();
    const requisicao = http.expectOne(endereco);
    const chave = requisicao.request.headers.get('Idempotency-Key');
    responderProblema(requisicao, 503, 'uniplus.concorrencia.espera_esgotada');
    await primeiro;
    expect(operacoes.envio().tipo).toBe('recusada');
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
  ])('8: repetição com status %i e código %s', async (status, code, esperado) => {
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
