import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AlteracoesDosArquivos } from '@uniplus/shared-inscricao/formulario';
import { ligarRelogioControlado, passarOTempo } from '@uniplus/shared-testing';

import { ESPERA_DA_CONSULTA_MS } from './avaliacao-da-inscricao.estado';
import { avaliacao, criarEstado, inicioPadrao, ok } from './avaliacao-da-inscricao.estado.testing';

describe('as alterações dos arquivos que a avaliação da inscrição considera', () => {
  const NA_CONSULTA: AlteracoesDosArquivos = new Map([['a1', { tipo: 'CONFIRMADO' }]]);
  const NA_GRAVACAO: AlteracoesDosArquivos = new Map([['a2', { tipo: 'CONFIRMADO' }]]);
  const DEPOIS_DO_PEDIDO: AlteracoesDosArquivos = new Map([['a2', { tipo: 'RETIRADO' }]]);
  let naPagina: AlteracoesDosArquivos;

  beforeEach(() => {
    ligarRelogioControlado();
    naPagina = NA_CONSULTA;
  });
  afterEach(() => vi.useRealTimers());

  const depoisDeConsultar = async () => {
    const { estado, servico } = criarEstado();
    estado.acompanhar(() => naPagina);
    estado.reavaliar(() => ({ respostas: {}, grupos: null }));
    await passarOTempo(ESPERA_DA_CONSULTA_MS);
    servico.responder(0, ok(avaliacao('Ampla concorrência')));
    return estado;
  };

  it('a consulta traz as do momento do pedido', async () => {
    const estado = await depoisDeConsultar();

    expect(estado.naTela()?.alteracoesConsideradas).toBe(NA_CONSULTA);
  });

  it('a gravação traz as do momento do pedido, e não as feitas até a resposta', async () => {
    const estado = await depoisDeConsultar();
    naPagina = NA_GRAVACAO;
    const pedido = estado.situacaoNoPedido();
    naPagina = DEPOIS_DO_PEDIDO;

    estado.aplicarDaGravacao(avaliacao('Escola pública'), pedido);

    expect(estado.naTela()?.alteracoesConsideradas).toBe(NA_GRAVACAO);
  });

  it('a gravação de respostas já trocadas não muda a avaliação nem o que ela considera', async () => {
    const estado = await depoisDeConsultar();
    const antes = estado.naTela();
    naPagina = NA_GRAVACAO;
    const pedido = estado.situacaoNoPedido();
    estado.reavaliar(() => ({ respostas: {}, grupos: null }));

    estado.aplicarDaGravacao(avaliacao('Escola pública'), pedido);

    expect(estado.naTela()?.alteracoesConsideradas).toBe(NA_CONSULTA);
    expect(estado.naTela()?.modalidades).toEqual(antes?.modalidades);
  });

  it('a avaliação que vem com a inscrição considera as que a leitura informa', async () => {
    const estado = await depoisDeConsultar();

    estado.iniciar(inicioPadrao({ alteracoesConsideradas: NA_GRAVACAO }));

    expect(estado.naTela()?.alteracoesConsideradas).toBe(NA_GRAVACAO);
  });
});
