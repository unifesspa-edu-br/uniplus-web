import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type ApiResult,
  MENSAGEM_PEDIDO_NAO_ENVIADO,
  pedidoNaoEnviado,
} from '@uniplus/shared-core/http';
import type { AlteracoesDosArquivos } from '@uniplus/shared-inscricao/formulario';
import {
  errorResult,
  ligarRelogioControlado,
  mockProblemDetails,
  okResult,
  passarOTempo,
} from '@uniplus/shared-testing';

import { ConsultaDaAvaliacao, ESPERA_DA_CONSULTA_MS, ehRecusaDaApi } from './consulta-da-avaliacao';

describe('a avaliação e as alterações dos arquivos que ela considera', () => {
  const aplicar = vi.fn();
  let alteracoes: AlteracoesDosArquivos;
  let respostas: Subject<ApiResult<string>>[];
  let consulta: ConsultaDaAvaliacao<string, string>;

  beforeEach(() => {
    ligarRelogioControlado();
    aplicar.mockReset();
    alteracoes = new Map();
    respostas = [];
    const avaliar = () => {
      const resposta = new Subject<ApiResult<string>>();
      respostas.push(resposta);
      return resposta;
    };
    consulta = TestBed.runInInjectionContext(
      () => new ConsultaDaAvaliacao({ avaliar, aplicar, alteracoes: () => alteracoes }),
    );
  });
  afterEach(() => vi.useRealTimers());

  it('considera o que foi confirmado durante a espera, antes de o pedido sair', async () => {
    consulta.pedir('respostas');
    const confirmado = new Map([['a1', { tipo: 'CONFIRMADO' as const }]]);
    alteracoes = confirmado;
    await passarOTempo(ESPERA_DA_CONSULTA_MS);

    respostas[0].next(okResult('avaliação'));

    expect(aplicar).toHaveBeenCalledExactlyOnceWith('avaliação', confirmado);
  });

  it('não considera a retirada feita depois de o pedido sair', async () => {
    const antes = new Map([['a1', { tipo: 'CONFIRMADO' as const }]]);
    alteracoes = antes;
    consulta.pedir('respostas');
    await passarOTempo(ESPERA_DA_CONSULTA_MS);

    alteracoes = new Map([['a1', { tipo: 'RETIRADO' as const }]]);
    respostas[0].next(okResult('avaliação'));

    expect(aplicar).toHaveBeenCalledExactlyOnceWith('avaliação', antes);
  });

  it('a consulta que falha não entrega alteração alguma, e repetir lê as de agora', async () => {
    consulta.pedir('respostas');
    await passarOTempo(ESPERA_DA_CONSULTA_MS);
    respostas[0].next(errorResult(mockProblemDetails({ status: 503 })));
    expect(aplicar).not.toHaveBeenCalled();

    const retirado = new Map([['a1', { tipo: 'RETIRADO' as const }]]);
    alteracoes = retirado;
    consulta.repetir();
    await passarOTempo(ESPERA_DA_CONSULTA_MS);
    respostas[1].next(okResult('avaliação'));

    expect(aplicar).toHaveBeenCalledExactlyOnceWith('avaliação', retirado);
  });

  it('a consulta barrada no login mostra o texto do pedido não enviado e pode ser repetida', async () => {
    consulta.pedir('respostas');
    await passarOTempo(ESPERA_DA_CONSULTA_MS);
    respostas[0].next(errorResult(pedidoNaoEnviado()));

    expect(consulta.erro()).toBe(MENSAGEM_PEDIDO_NAO_ENVIADO);
    expect(consulta.calculando()).toBe(false);
    consulta.repetir();
    expect(consulta.calculando()).toBe(true);
  });
});

describe('ehRecusaDaApi', () => {
  it('trata o pedido não enviado como falha passageira, e não como recusa da API', () => {
    expect(ehRecusaDaApi(pedidoNaoEnviado())).toBe(false);
    expect(ehRecusaDaApi(mockProblemDetails({ status: 422 }))).toBe(true);
    expect(ehRecusaDaApi(mockProblemDetails({ status: 503 }))).toBe(false);
  });
});
