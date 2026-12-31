import type { WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { TestRequest } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { umMotivoNoDocumento } from '../../../shared/motivos/motivos.testing';
import { FaseEmEdicao } from '../fase-em-edicao';
import {
  FASE_ID,
  FORA_DO_PRAZO_NO_CADASTRO,
  MOTIVO_SEM_RESULTADO,
  OUTRA_FASE_ID,
  PROBLEMA_JSON,
  ROTA_DA_ESCOLHA_DO_PROCESSO,
  SEM_RESULTADO_NO_CADASTRO,
  carregarComOServidor,
  corpoDoProblema,
  escolhidoPeloProcesso,
  esperar,
  montarOStoreDosMotivos,
  rotaDoMotivoNaFase,
  type Montagem,
} from './motivos-da-fase.testing';

const CADASTRO = [SEM_RESULTADO_NO_CADASTRO, FORA_DO_PRAZO_NO_CADASTRO];
const OCUPADO = 'uniplus.teste.indisponivel';
const SEM_RESULTADO = umMotivoNoDocumento({ faseChave: FASE_ID }, { codigo: 'SEM_RESULTADO_INEP' });
const FORA_DO_PRAZO = umMotivoNoDocumento({ faseChave: FASE_ID }, { codigo: 'FORA_DO_PRAZO' });

describe('MotivosDaFaseStore: a repetição de um pedido', () => {
  let montagem: Montagem;

  beforeEach(async () => {
    montagem = montarOStoreDosMotivos();
    await carregarComOServidor(montagem, CADASTRO, []);
  });
  afterEach(() => montagem.controller.verify());

  const chaveDe = (pedido: TestRequest) => pedido.request.headers.get('Idempotency-Key');
  const abrirFase = (id: string) =>
    (TestBed.inject(FaseEmEdicao).faseAberta as WritableSignal<string>).set(id);

  async function reler(escolha: readonly unknown[] = []): Promise<void> {
    await esperar();
    montagem.controller.expectOne(ROTA_DA_ESCOLHA_DO_PROCESSO).flush(escolha);
    await esperar();
  }

  /** Responde ao pedido em curso para o motivo e devolve a chave com que ele saiu. */
  async function responder(status: number, motivoId = MOTIVO_SEM_RESULTADO) {
    const pedido = montagem.controller.expectOne(rotaDoMotivoNaFase(motivoId));
    if (status === 0) pedido.error(new ProgressEvent('error'));
    else if (status === 204) pedido.flush(null, { status, statusText: 'No Content' });
    else {
      const opcoes = { status, statusText: 'Recusa', headers: PROBLEMA_JSON };
      pedido.flush(corpoDoProblema(status, OCUPADO), opcoes);
    }
    return chaveDe(pedido);
  }

  it.each([0, 500, 503])(
    'sem resposta segura (%i), repete o mesmo pedido com a mesma chave',
    async (status) => {
      void montagem.store.escolher(SEM_RESULTADO);
      const primeira = await responder(status);
      await reler();

      void montagem.store.escolher(SEM_RESULTADO);

      expect(await responder(204)).toBe(primeira);
      await reler();
    },
  );

  it('"Tentar de novo" leva a mesma chave quando o servidor pode ter atendido o pedido', async () => {
    void montagem.store.escolher(SEM_RESULTADO);
    const primeira = await responder(503);
    await reler();
    expect(montagem.store.podeTentarDeNovo()).toBe(true);

    void montagem.store.tentarDeNovo();

    expect(await responder(204)).toBe(primeira);
    await reler();
  });

  it('usa outra chave quando o motivo ou a ação muda', async () => {
    void montagem.store.escolher(SEM_RESULTADO);
    const daInclusao = await responder(0);
    await reler();
    void montagem.store.escolher(FORA_DO_PRAZO);
    const deOutroMotivo = await responder(0, FORA_DO_PRAZO_NO_CADASTRO.id);
    await reler([escolhidoPeloProcesso(FORA_DO_PRAZO_NO_CADASTRO)]);
    void montagem.store.retirar(FORA_DO_PRAZO);
    const daRetirada = await responder(204, FORA_DO_PRAZO_NO_CADASTRO.id);
    await reler();

    expect(new Set([daInclusao, deOutroMotivo, daRetirada]).size).toBe(3);
  });

  it('usa outra chave depois de o servidor recusar o pedido', async () => {
    void montagem.store.escolher(SEM_RESULTADO);
    const primeira = await responder(422);
    await reler();

    void montagem.store.escolher(SEM_RESULTADO);

    expect(await responder(204)).not.toBe(primeira);
    await reler();
  });

  it('trocar de fase descarta o pedido, que não vai à fase aberta nem volta com a anterior', async () => {
    void montagem.store.escolher(SEM_RESULTADO);
    await responder(503);
    await reler();
    abrirFase(OUTRA_FASE_ID);

    expect(montagem.store.podeTentarDeNovo()).toBe(false);
    expect(montagem.store.recusa()).toBeNull();
    await montagem.store.tentarDeNovo();
    abrirFase(FASE_ID);
    await montagem.store.tentarDeNovo();

    montagem.controller.expectNone(rotaDoMotivoNaFase(MOTIVO_SEM_RESULTADO, OUTRA_FASE_ID));
    montagem.controller.expectNone(rotaDoMotivoNaFase(MOTIVO_SEM_RESULTADO));
  });

  it('trocar de fase durante o envio não oferece repetir nela o pedido da outra', async () => {
    void montagem.store.escolher(SEM_RESULTADO);
    abrirFase(OUTRA_FASE_ID);
    await responder(503);
    await reler();

    expect(montagem.store.podeTentarDeNovo()).toBe(false);
    expect(montagem.store.recusa()).toBeNull();
  });

  it('trocar de processo durante o envio libera o novo e descarta o pedido do anterior', async () => {
    void montagem.store.escolher(SEM_RESULTADO);
    montagem.processo.processoSeletivoId.set('outro-processo');
    montagem.processo.geracao.update((geracao) => geracao + 1);
    expect(montagem.store.gravando()).toBe(false);

    await responder(503);
    await esperar();

    expect(montagem.store.podeTentarDeNovo()).toBe(false);
    expect(montagem.store.recusa()).toBeNull();
    montagem.controller.expectNone(ROTA_DA_ESCOLHA_DO_PROCESSO);
  });
});
