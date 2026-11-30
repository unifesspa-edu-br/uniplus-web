import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { GravacaoDoProcesso } from './gravacao-do-processo';

export interface CenarioDePendencia {
  readonly http: HttpTestingController;
  readonly gravacao: GravacaoDoProcesso;
  readonly rota: string;
  readonly iniciar: () => Promise<unknown>;
  readonly alterarRascunho: () => void;
  readonly responderLeituras?: () => void;
  readonly quandoEstavel: () => Promise<unknown>;
}

async function aguardar(cenario: CenarioDePendencia): Promise<void> {
  await cenario.quandoEstavel();
  cenario.responderLeituras?.();
  await cenario.quandoEstavel();
}

function falhar(requisicao: TestRequest): void {
  requisicao.error(new ProgressEvent('error'));
}

async function iniciarSemResposta(cenario: CenarioDePendencia): Promise<TestRequest> {
  const primeira = cenario.iniciar();
  await aguardar(cenario);
  const requisicao = cenario.http.expectOne(cenario.rota);
  falhar(requisicao);
  await aguardar(cenario);
  await primeira;
  return requisicao;
}

function conferirMesmoPedido(original: TestRequest, repetida: TestRequest): void {
  expect(repetida.request.body).toEqual(original.request.body);
  expect(repetida.request.headers.get('Idempotency-Key')).toBe(
    original.request.headers.get('Idempotency-Key'),
  );
  expect(original.request.headers.get('Idempotency-Key')).toBeTruthy();
}

async function sucesso(cenario: CenarioDePendencia): Promise<void> {
  const original = await iniciarSemResposta(cenario);
  const resultado = cenario.gravacao.repetirGravacaoPendente();
  const repetida = cenario.http.expectOne(cenario.rota);
  conferirMesmoPedido(original, repetida);
  repetida.flush(null, { status: 204, statusText: 'No Content' });
  await expect(resultado).resolves.toMatchObject({ ok: true });
  expect(cenario.gravacao.gravacaoSemResposta()).toBeNull();
}

async function recusaFinal(cenario: CenarioDePendencia): Promise<void> {
  await iniciarSemResposta(cenario);
  const resultado = cenario.gravacao.repetirGravacaoPendente();
  cenario.http
    .expectOne(cenario.rota)
    .flush({ title: 'Recusado', status: 422 }, { status: 422, statusText: 'Unprocessable Entity' });
  await expect(resultado).resolves.toMatchObject({ ok: false, inconclusiva: false });
  expect(cenario.gravacao.gravacaoSemResposta()).toBeNull();
}

async function falhaRepetida(cenario: CenarioDePendencia): Promise<void> {
  const original = await iniciarSemResposta(cenario);
  const resultado = cenario.gravacao.repetirGravacaoPendente();
  const repetida = cenario.http.expectOne(cenario.rota);
  conferirMesmoPedido(original, repetida);
  falhar(repetida);
  await expect(resultado).resolves.toMatchObject({ ok: false, inconclusiva: true });
  expect(cenario.gravacao.gravacaoSemResposta()).not.toBeNull();
}

async function outraGravacao(cenario: CenarioDePendencia): Promise<void> {
  await iniciarSemResposta(cenario);
  cenario.alterarRascunho();
  const resultado = cenario.iniciar();
  await aguardar(cenario);
  expect(JSON.stringify(await resultado)).toContain('uniplus.client.gravacao_sem_resposta');
  cenario.http.expectNone(() => true);
}

async function doisCliques(cenario: CenarioDePendencia): Promise<void> {
  const primeira = cenario.iniciar();
  const segunda = cenario.iniciar();
  await aguardar(cenario);
  const requisicao = cenario.http.expectOne(cenario.rota);
  cenario.http.expectNone(cenario.rota);
  requisicao.error(new ProgressEvent('error'));
  await aguardar(cenario);
  await Promise.all([primeira, segunda]);
}

export function testarPendenciaDoPasso(montar: () => Promise<CenarioDePendencia>): void {
  describe('gravação sem resposta', () => {
    let cenario: CenarioDePendencia;
    beforeEach(async () => {
      cenario = await montar();
    });
    afterEach(() => cenario.http.verify());
    it('repete o pedido e libera a pendência após sucesso', () => sucesso(cenario));
    it('libera a pendência após recusa final na repetição', () => recusaFinal(cenario));
    it('mantém corpo e chave após nova falha de rede', () => falhaRepetida(cenario));
    it('barra outra gravação sem chamar a API', () => outraGravacao(cenario));
    it('envia uma única requisição em dois cliques simultâneos', () => doisCliques(cenario));
  });
}
