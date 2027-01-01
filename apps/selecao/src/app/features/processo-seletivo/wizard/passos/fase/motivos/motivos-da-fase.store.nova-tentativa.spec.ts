import type { TestRequest } from '@angular/common/http/testing';
import { afterEach, describe, expect, it } from 'vitest';

import {
  FORA_DO_PRAZO_NO_CADASTRO,
  ROTA_DA_ESCOLHA_DO_PROCESSO,
  ROTA_DO_CADASTRO,
  carregarComOServidor,
  esperar,
  montarOStoreDosMotivos,
  type Montagem,
} from './motivos-da-fase.testing';

const ERRO = { status: 500, statusText: 'Erro' };
const CADASTRO = [FORA_DO_PRAZO_NO_CADASTRO];

let montagem: Montagem;

const cadastro = (): TestRequest[] =>
  montagem.controller.match((pedido) => pedido.url === ROTA_DO_CADASTRO);
const escolha = (): TestRequest[] => montagem.controller.match(ROTA_DA_ESCOLHA_DO_PROCESSO);

/** Responde o único pedido de cada lista: `null` é a falha do servidor. */
async function responder(
  doCadastro: readonly TestRequest[],
  daEscolha: readonly TestRequest[],
  { cadastroFalha = false, escolhaFalha = false } = {},
): Promise<void> {
  doCadastro.forEach((pedido) =>
    cadastroFalha ? pedido.flush(null, ERRO) : pedido.flush(CADASTRO),
  );
  daEscolha.forEach((pedido) => (escolhaFalha ? pedido.flush(null, ERRO) : pedido.flush([])));
  await esperar();
}

async function abrir(falhas: { cadastroFalha?: boolean; escolhaFalha?: boolean }): Promise<void> {
  montagem = montarOStoreDosMotivos();
  montagem.store.carregar();
  await responder(cadastro(), escolha(), falhas);
}

/** A nova tentativa do aviso e os pedidos que ela fez, por lista. */
function tentar(): readonly [TestRequest[], TestRequest[]] {
  void montagem.store.tentarALeitura();
  return [cadastro(), escolha()];
}

describe('MotivosDaFaseStore: nova tentativa da leitura', () => {
  afterEach(() => montagem.controller.verify());

  it('com a falha só do cadastro, pede só o cadastro', async () => {
    await abrir({ cadastroFalha: true });

    const [doCadastro, daEscolha] = tentar();

    expect([doCadastro.length, daEscolha.length]).toEqual([1, 0]);
    await responder(doCadastro, daEscolha);
    expect(montagem.store.falhaDeLeitura()).toBeNull();
    expect(montagem.store.cadastro()).toEqual(CADASTRO);
  });

  it('com a falha só da escolha do processo, pede só a escolha', async () => {
    await abrir({ escolhaFalha: true });

    const [doCadastro, daEscolha] = tentar();

    expect([doCadastro.length, daEscolha.length]).toEqual([0, 1]);
    await responder(doCadastro, daEscolha);
    expect(montagem.store.falhaDeLeitura()).toBeNull();
  });

  it('depois de as duas falharem e uma responder, pede só a outra', async () => {
    await abrir({ cadastroFalha: true, escolhaFalha: true });
    const [primeiroCadastro, primeiraEscolha] = tentar();
    await responder(primeiroCadastro, primeiraEscolha, { escolhaFalha: true });

    const [doCadastro, daEscolha] = tentar();

    expect([doCadastro.length, daEscolha.length]).toEqual([0, 1]);
    await responder(doCadastro, daEscolha);
  });

  it('depois de uma leitura completa, pede as duas, ainda que só a releitura da escolha falhe', async () => {
    montagem = montarOStoreDosMotivos();
    await carregarComOServidor(montagem, CADASTRO, []);
    void montagem.doProcesso.reler();
    await responder([], escolha(), { escolhaFalha: true });

    const [doCadastro, daEscolha] = tentar();

    expect([doCadastro.length, daEscolha.length]).toEqual([1, 1]);
    await responder(doCadastro, daEscolha);
  });
});
