import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AlteracoesDosArquivos } from '@uniplus/shared-inscricao/formulario';
import { ligarRelogioControlado, passarOTempo } from '@uniplus/shared-testing';

import { ESPERA_DA_CONSULTA_MS } from './avaliacao-da-inscricao.estado';
import { avaliacao, criarEstado, inicioPadrao, ok } from './avaliacao-da-inscricao.estado.testing';

describe('as alterações dos arquivos que a avaliação da inscrição considera', () => {
  const ALTERACOES: AlteracoesDosArquivos = new Map([['a1', 'CONFIRMADO']]);

  beforeEach(() => ligarRelogioControlado());
  afterEach(() => vi.useRealTimers());

  const depoisDeConsultar = async () => {
    const { estado, servico } = criarEstado();
    estado.acompanhar(() => ALTERACOES);
    estado.reavaliar(() => ({ respostas: {}, grupos: null }));
    await passarOTempo(ESPERA_DA_CONSULTA_MS);
    servico.responder(0, ok(avaliacao('Ampla concorrência')));
    return estado;
  };

  it('a consulta traz as do momento do pedido, e a da gravação as mantém', async () => {
    const estado = await depoisDeConsultar();
    expect(estado.naTela()?.alteracoesConsideradas).toBe(ALTERACOES);

    estado.aplicarDaGravacao(avaliacao('Escola pública'), estado.revisao());

    expect(estado.naTela()?.alteracoesConsideradas).toBe(ALTERACOES);
  });

  it('a avaliação que vem com a inscrição começa sem nenhuma', async () => {
    const estado = await depoisDeConsultar();

    estado.iniciar(inicioPadrao());

    expect(estado.naTela()?.alteracoesConsideradas?.size).toBe(0);
  });
});
