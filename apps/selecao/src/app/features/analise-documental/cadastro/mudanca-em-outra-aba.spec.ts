import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { RespostaDaConferenciaCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ITENS, TelaDaGravacao, comItens } from './gravacao-do-rascunho.testing';

type Resposta = RespostaDaConferenciaCodigo;

const gravadoCom = (versaoDasMarcacoes: string, respostas: readonly (Resposta | undefined)[]) =>
  comItens({
    itensDeConferencia: ITENS.map((item, posicao) => ({ ...item, resposta: respostas[posicao] })),
    rascunhoDaConferencia: { versaoDasMarcacoes, gravadoEm: '2027-02-01T12:00:00Z', pedidos: [] },
  });

describe('leitura que mostra o rascunho gravado por outra aba', () => {
  let tela: TelaDaGravacao;

  beforeEach(() => {
    ligarRelogioControlado();
    tela = new TelaDaGravacao();
  });

  afterEach(() => {
    try {
      tela.desmontar();
    } finally {
      vi.useRealTimers();
    }
  });

  async function relerCom(
    cadastro = gravadoCom('v2', [RespostaDaConferenciaCodigo.ATENDIDO]),
  ): Promise<void> {
    tela.leitura().reler();
    await tela.assentar();
    await tela.responder(cadastro);
    await tela.aguardarOEnvio();
  }

  it('com mudança por gravar, para, mostra os dois valores e só grava a pedido', async () => {
    await tela.abrir(gravadoCom('v1', []));
    await tela.marcar(0, 1);

    await relerCom();

    tela.semEnvio();
    expect(tela.opcao(0, 1).checked).toBe(true);
    expect(tela.grupo(0).textContent).toContain('mudaram em outra aba');
    expect(tela.grupo(0).textContent).toContain('O que está gravado: Atendido.');
    await tela.clicar('Gravar o que falta');
    const pedido = tela.envio();
    expect(pedido.request.body).toEqual({
      versaoDasMarcacoes: 'v2',
      marcacoes: [{ chave: 'c1', resposta: RespostaDaConferenciaCodigo.NAO_ATENDIDO }],
    });
    await tela.gravado(pedido, 'v3');
  });

  it('a primeira gravação da outra aba também conta como mudança', async () => {
    await tela.abrir();
    await tela.marcar(0, 1);

    await relerCom(gravadoCom('v1', []));

    tela.semEnvio();
    expect(tela.grupo(0).textContent).toContain('mudaram em outra aba');
  });

  it('com a mesma versão, a mudança segue sem esperar a pessoa', async () => {
    await tela.abrir(gravadoCom('v1', []));
    await tela.marcar(0, 1);

    await relerCom(gravadoCom('v1', []));

    await tela.gravado(tela.envio(), 'v2');
    expect(tela.texto()).not.toContain('outra aba');
  });

  it('sem nada por gravar, a versão nova é só aceita', async () => {
    await tela.abrir(gravadoCom('v1', []));

    await relerCom();

    expect(tela.gravacao().versaoDasMarcacoes()).toBe('v2');
    expect(tela.texto()).not.toContain('outra aba');
  });

  it('a versão que veio do próprio envio sem resposta não é mudança de outra aba', async () => {
    await tela.abrir(gravadoCom('v1', []));
    await tela.marcar(0);
    await tela.aguardarOEnvio();
    const pedido = tela.envio();
    await tela.marcar(1);
    await tela.semResposta(pedido);

    await tela.responder(gravadoCom('v2', [RespostaDaConferenciaCodigo.ATENDIDO]));

    expect(tela.grupo(0).textContent).toContain('Gravada.');
    expect(tela.texto()).not.toContain('outra aba');
    expect(tela.gravacao().marcacoes.exigemAcao()).toEqual([]);
    await tela.clicar('Gravar o que falta');
    await tela.gravado(tela.envio(), 'v3');
  });

  it('depois do envio sem resposta, o que outra aba gravou ainda é apontado', async () => {
    await tela.abrir(gravadoCom('v1', []));
    await tela.marcar(0);
    await tela.aguardarOEnvio();
    await tela.semResposta(tela.envio());

    await tela.responder(gravadoCom('v2', [RespostaDaConferenciaCodigo.NAO_ATENDIDO]));

    expect(tela.grupo(0).textContent).toContain('mudaram em outra aba');
    expect(tela.gravacao().marcacoes.exigemAcao()).toEqual(['c1']);
  });

  it('não diz que gravou o que faltava quando o item saiu da lista', async () => {
    await tela.abrir();
    await tela.marcar(0);
    await tela.aguardarOEnvio();
    await tela.semResposta(tela.envio());
    await tela.clicar('Gravar o que falta');

    await tela.responder(comItens({ itensDeConferencia: ITENS.slice(1) }));
    await tela.aguardarOEnvio();

    tela.semEnvio();
    expect(tela.texto()).not.toContain('O que faltava foi gravado.');
    expect(tela.gravacao().marcacoes.semItem()).toEqual({
      c1: RespostaDaConferenciaCodigo.ATENDIDO,
    });
  });
});
