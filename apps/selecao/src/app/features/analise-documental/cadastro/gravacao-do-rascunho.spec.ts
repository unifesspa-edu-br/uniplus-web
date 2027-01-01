import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { RespostaDaConferenciaCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { URL_DO_CADASTRO } from './cadastro.testing';
import { ITENS, TelaDaGravacao, comItens } from './gravacao-do-rascunho.testing';

describe('gravação das marcações', () => {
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

  it('junta os cliques em um só envio, com o que mudou e a versão do cadastro', async () => {
    await tela.abrir();

    await tela.marcar(0);
    await tela.marcar(1, 1);
    tela.semEnvio();
    await tela.aguardarOEnvio();

    const pedido = tela.envio();
    expect(pedido.request.headers.get('If-Match')).toBe('"1"');
    expect(pedido.request.body).toEqual({
      marcacoes: [
        { chave: 'c1', resposta: RespostaDaConferenciaCodigo.ATENDIDO },
        { chave: 'c2', resposta: RespostaDaConferenciaCodigo.NAO_ATENDIDO },
      ],
    });
    await tela.gravado(pedido);
    expect(tela.grupo(0).textContent).toContain('Gravada.');
    expect(tela.gravacao().pendente()).toBe(false);
  });

  it('nunca tem dois envios em curso e o seguinte leva a versão devolvida', async () => {
    await tela.abrir(
      comItens({
        rascunhoDaConferencia: { versaoDasMarcacoes: 'v0', gravadoEm: 'x', pedidos: [] },
      }),
    );
    await tela.marcar(0);
    await tela.aguardarOEnvio();
    const primeiro = tela.envio();
    expect(primeiro.request.body.versaoDasMarcacoes).toBe('v0');

    await tela.marcar(1);
    await tela.aguardarOEnvio();
    tela.semEnvio();
    await tela.gravado(primeiro, 'v1');
    await tela.aguardarOEnvio();

    const segundo = tela.envio();
    expect(segundo.request.body).toEqual({
      versaoDasMarcacoes: 'v1',
      marcacoes: [{ chave: 'c2', resposta: RespostaDaConferenciaCodigo.ATENDIDO }],
    });
    await tela.gravado(segundo, 'v2');
  });

  it('envia sem versão quando a resposta anterior não trouxe uma versão', async () => {
    await tela.abrir(
      comItens({ rascunhoDaConferencia: { versaoDasMarcacoes: 'v0', gravadoEm: 'x' } }),
    );
    await tela.marcar(0);
    await tela.aguardarOEnvio();
    const primeiro = tela.envio();
    expect(primeiro.request.body.versaoDasMarcacoes).toBe('v0');
    primeiro.flush({ itensSemMarcacao: [] });
    await tela.assentar();

    await tela.marcar(1);
    await tela.aguardarOEnvio();
    const segundo = tela.envio();
    expect(segundo.request.body.versaoDasMarcacoes).toBeUndefined();
    await tela.gravado(segundo);
  });

  it('envia de novo o item mudado enquanto o envio dele estava em curso', async () => {
    await tela.abrir();
    await tela.marcar(0);
    await tela.aguardarOEnvio();
    const primeiro = tela.envio();

    await tela.marcar(0, 2);
    await tela.gravado(primeiro);
    await tela.aguardarOEnvio();

    const segundo = tela.envio();
    expect(segundo.request.body.marcacoes).toEqual([{ chave: 'c1', resposta: 'NAO_SE_APLICA' }]);
    await tela.gravado(segundo, 'v2');
  });

  it('manda resposta nula ao tirar a marcação e nada quando a escolha volta ao gravado', async () => {
    await tela.abrir(
      comItens({
        itensDeConferencia: [{ ...ITENS[0], resposta: RespostaDaConferenciaCodigo.ATENDIDO }],
      }),
    );

    await tela.marcar(0, 1);
    await tela.marcar(0, 0);
    await tela.aguardarOEnvio();
    tela.semEnvio();

    await tela.clicar('Limpar resposta: Item um');
    await tela.aguardarOEnvio();
    const pedido = tela.envio();
    expect(pedido.request.body.marcacoes).toEqual([{ chave: 'c1', resposta: null }]);
    await tela.gravado(pedido);
  });

  it('depois de mudança em outra aba, lê de novo, guarda a escolha e só grava a pedido', async () => {
    await tela.abrir();
    await tela.marcar(0, 1);
    await tela.aguardarOEnvio();
    await tela.recusar(tela.envio(), 409, {
      code: 'uniplus.selecao.conferencia_da_banca.alterada_em_outra_aba',
    });

    await tela.responder(
      comItens({
        itensDeConferencia: [
          { ...ITENS[0], resposta: RespostaDaConferenciaCodigo.ATENDIDO },
          ITENS[1],
          ITENS[2],
        ],
        rascunhoDaConferencia: { versaoDasMarcacoes: 'v9', gravadoEm: 'x', pedidos: [] },
      }),
    );
    await tela.aguardarOEnvio();

    tela.semEnvio();
    expect(tela.opcao(0, 1).checked).toBe(true);
    expect(tela.grupo(0).textContent).toContain('mudaram em outra aba');
    expect(tela.grupo(0).textContent).toContain('O que está gravado: Atendido.');
    await tela.clicar('Gravar o que falta');
    const repetido = tela.envio();
    expect(repetido.request.body).toEqual({
      versaoDasMarcacoes: 'v9',
      marcacoes: [{ chave: 'c1', resposta: RespostaDaConferenciaCodigo.NAO_ATENDIDO }],
    });
    await tela.gravado(repetido, 'v10');
    expect(tela.texto()).toContain('O que faltava foi gravado.');
  });

  it('limpar durante um envio que fica sem resposta continua por gravar', async () => {
    await tela.abrir();
    await tela.marcar(0);
    await tela.aguardarOEnvio();
    const primeiro = tela.envio();
    await tela.clicar('Limpar resposta: Item um');

    await tela.semResposta(primeiro);
    await tela.responder(
      comItens({
        itensDeConferencia: [
          { ...ITENS[0], resposta: RespostaDaConferenciaCodigo.ATENDIDO },
          ITENS[1],
          ITENS[2],
        ],
      }),
    );

    expect(tela.gravacao().pendente()).toBe(true);
    await tela.clicar('Gravar o que falta');
    const repetido = tela.envio();
    expect(repetido.request.body.marcacoes).toEqual([{ chave: 'c1', resposta: null }]);
    await tela.gravado(repetido);
    expect(tela.gravacao().pendente()).toBe(false);
  });

  it('sem resposta do servidor, não afirma que não gravou, mantém a escolha e permite repetir', async () => {
    await tela.abrir();
    await tela.marcar(0);
    await tela.aguardarOEnvio();

    await tela.semResposta(tela.envio());
    await tela.responder(comItens());

    expect(tela.grupo(0).textContent).toContain('Sem resposta do servidor.');
    expect(tela.grupo(0).textContent).not.toContain('Não foi gravada');
    expect(tela.gravacao().pendente()).toBe(true);
    await tela.clicar('Gravar o que falta');
    await tela.gravado(tela.envio());
    expect(tela.gravacao().pendente()).toBe(false);
  });

  it('recusados alguns itens, mostra o motivo neles e envia os demais', async () => {
    await tela.abrir();
    await tela.marcar(0);
    await tela.marcar(1);
    await tela.aguardarOEnvio();

    await tela.recusar(tela.envio(), 422, {
      errors: [{ field: 'marcacoes[0].chave', code: 'x', message: 'Item fora da lista.' }],
    });
    await tela.responder(comItens());
    await tela.aguardarOEnvio();

    const restante = tela.envio();
    expect(restante.request.body.marcacoes).toEqual([
      { chave: 'c2', resposta: RespostaDaConferenciaCodigo.ATENDIDO },
    ]);
    await tela.gravado(restante);
    expect(tela.grupo(0).textContent).toContain('Item fora da lista.');
  });

  it('perdido o acesso ao gravar, tira o cadastro da tela e não envia mais', async () => {
    await tela.abrir();
    await tela.marcar(0);
    await tela.aguardarOEnvio();

    await tela.recusar(tela.envio(), 404, { code: 'uniplus.selecao.avaliacao.nao_encontrada' });
    await tela.aguardarOEnvio();

    expect(tela.texto()).toContain('O que você fez não foi gravado');
    expect(tela.todos('fieldset')).toHaveLength(0);
    expect(tela.gravacao().pendente()).toBe(false);
  });

  it('não grava as marcações de um cadastro no outro que a tela passa a mostrar', async () => {
    await tela.abrir();
    await tela.marcar(0);

    tela.fixture.componentRef.setInput('avaliacaoId', 'a2');
    await tela.assentar();
    tela.http
      .expectOne(URL_DO_CADASTRO.replace('/a1', '/a2'))
      .flush(comItens({ avaliacaoId: 'a2' }));
    await tela.assentar();
    await tela.aguardarOEnvio();

    tela.http.expectNone((pedido) => pedido.method === 'PATCH');
    expect(tela.opcao(0, 0).checked).toBe(false);
    expect(tela.gravacao().pendente()).toBe(false);
  });

  it('descarta a pausa anterior sem liberar a pausa do novo cadastro', async () => {
    await tela.abrir();
    const anterior = tela.gravacao().pausarParaAtualizar();
    tela.fixture.componentRef.setInput('avaliacaoId', 'a2');
    await tela.assentar();
    tela.http
      .expectOne(URL_DO_CADASTRO.replace('/a1', '/a2'))
      .flush(comItens({ avaliacaoId: 'a2' }));
    await tela.assentar();
    const atual = tela.gravacao().pausarParaAtualizar();
    anterior.terminar();
    await tela.marcar(0);
    await tela.aguardarOEnvio();
    const rascunhoDoNovo = `${URL_DO_CADASTRO.replace('/a1', '/a2')}/rascunho-da-conferencia`;
    tela.http.expectNone(rascunhoDoNovo);
    atual.terminar();
    await tela.aguardarOEnvio();
    await tela.gravado(tela.http.expectOne(rascunhoDoNovo));
  });

  it('suspensa para outro comando, espera o envio em curso e não começa outro', async () => {
    await tela.abrir();
    await tela.marcar(0);
    await tela.aguardarOEnvio();
    const emCurso = tela.envio();
    let parada = false;

    const suspensao = tela
      .gravacao()
      .suspender()
      .then(() => (parada = true));
    await tela.marcar(1);
    expect(parada).toBe(false);
    await tela.gravado(emCurso);
    await suspensao;
    await tela.aguardarOEnvio();

    tela.semEnvio();
    tela.gravacao().retomar();
    await tela.aguardarOEnvio();
    await tela.gravado(tela.envio(), 'v2');
  });

  it.each([true, false])(
    'a atualização espera a gravação e preserva marcações, leitura aceita: %s',
    async (aceita) => {
      await tela.abrir();
      await tela.marcar(0);
      await tela.aguardarOEnvio();
      const primeiro = tela.envio();
      const atualizacao = tela.leitura().atualizar();
      await tela.marcar(1);
      tela.http.expectNone(URL_DO_CADASTRO);
      await tela.gravado(primeiro);
      const consulta = tela.pedidoDoCadastro();
      await tela.marcar(2);
      await tela.aguardarOEnvio();
      tela.semEnvio();
      if (aceita) {
        consulta.flush(
          comItens({
            itensDeConferencia: [
              { ...ITENS[0], resposta: RespostaDaConferenciaCodigo.ATENDIDO },
              ITENS[1],
              ITENS[2],
            ],
            rascunhoDaConferencia: { versaoDasMarcacoes: 'v1', gravadoEm: 'x' },
          }),
          { headers: { ETag: '"2"' } },
        );
      } else await tela.recusar(consulta, 500, {});
      expect(await atualizacao).toBe(aceita ? 'mudou' : 'falhou');
      await tela.assentar();
      await tela.aguardarOEnvio();
      const segundo = tela.envio();
      expect(segundo.request.headers.get('If-Match')).toBe(aceita ? '"2"' : '"1"');
      expect(segundo.request.body.marcacoes).toEqual([
        { chave: 'c2', resposta: RespostaDaConferenciaCodigo.ATENDIDO },
        { chave: 'c3', resposta: RespostaDaConferenciaCodigo.ATENDIDO },
      ]);
      await tela.gravado(segundo, 'v2');
      expect(tela.gravacao().pendente()).toBe(false);
    },
  );

  it('avisa ao fechar a página enquanto há marcação não gravada', async () => {
    await tela.abrir();
    await tela.marcar(0);
    const antes = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(antes);

    await tela.aguardarOEnvio();
    await tela.gravado(tela.envio());
    const depois = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(depois);

    expect([antes.defaultPrevented, depois.defaultPrevented]).toEqual([true, false]);
  });
});
