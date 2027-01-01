import { ligarRelogioControlado } from '@uniplus/shared-testing';
import {
  RespostaDaConferenciaCodigo,
  SituacaoDoCadastroCodigo,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ITENS, TelaDaGravacao, comItens } from './gravacao-do-rascunho.testing';

const comPrimeiroGravado = (versaoDasMarcacoes = 'v1') =>
  comItens({
    itensDeConferencia: [
      { ...ITENS[0], resposta: RespostaDaConferenciaCodigo.ATENDIDO },
      ITENS[1],
      ITENS[2],
    ],
    rascunhoDaConferencia: { versaoDasMarcacoes, gravadoEm: '2027-02-01T12:00:00Z', pedidos: [] },
  });

describe('desfechos da gravação do rascunho', () => {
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

  async function enviarOPrimeiro() {
    await tela.abrir();
    await tela.marcar(0);
    await tela.aguardarOEnvio();
    return tela.envio();
  }

  it('gravado, segue com a versão devolvida sem ler o cadastro de novo', async () => {
    await tela.gravado(await enviarOPrimeiro(), 'v1');
    await tela.aguardarOEnvio();

    tela.http.expectNone((pedido) => pedido.method === 'GET');
    expect(tela.gravacao().versaoDasMarcacoes()).toBe('v1');
  });

  it('sem resposta, lê antes de enviar, e o que já estava gravado deixa de faltar', async () => {
    await tela.semResposta(await enviarOPrimeiro());
    await tela.clicar('Gravar o que falta');
    await tela.aguardarOEnvio();
    tela.semEnvio();

    await tela.responder(comPrimeiroGravado());
    await tela.aguardarOEnvio();

    tela.semEnvio();
    expect(tela.gravacao().pendente()).toBe(false);
    expect(tela.grupo(0).textContent).toContain('Gravada.');
    expect(tela.texto()).toContain('O que faltava foi gravado.');
    expect(tela.texto()).not.toContain('outra aba');
  });

  it('sem resposta e sem ter gravado, tudo o que falta espera a pessoa', async () => {
    const pedido = await enviarOPrimeiro();
    await tela.marcar(1);
    await tela.recusar(pedido, 503, {});
    await tela.responder(comItens());
    await tela.aguardarOEnvio();

    tela.semEnvio();
    await tela.clicar('Gravar o que falta');
    const repetido = tela.envio();
    expect(repetido.request.body.marcacoes).toEqual([
      { chave: 'c1', resposta: RespostaDaConferenciaCodigo.ATENDIDO },
      { chave: 'c2', resposta: RespostaDaConferenciaCodigo.ATENDIDO },
    ]);
    await tela.gravado(repetido);
  });

  it('se a leitura depois do envio sem resposta falha, nada é enviado até ela dar certo', async () => {
    await tela.semResposta(await enviarOPrimeiro());
    await tela.recusar(tela.pedidoDoCadastro(), 500, {});
    tela.gravacao().gravarPendentes();
    await tela.aguardarOEnvio();
    tela.semEnvio();

    tela.um<HTMLButtonElement>('ui-falha-de-leitura button').click();
    await tela.assentar();
    await tela.responder(comPrimeiroGravado('v5'));

    expect(tela.gravacao().pendente()).toBe(false);
    expect(tela.gravacao().versaoDasMarcacoes()).toBe('v5');
  });

  it.each([
    [409, 'uniplus.selecao.conferencia_da_banca.alterada_em_outra_aba'],
    [412, 'uniplus.selecao.avaliacao.precondicao_falhou'],
  ])('na recusa %s, para também o que ainda não tinha sido enviado', async (status, code) => {
    const pedido = await enviarOPrimeiro();
    await tela.marcar(1, 1);
    await tela.recusar(pedido, status, { code });
    await tela.responder(comItens(), '"2"');
    await tela.aguardarOEnvio();

    tela.semEnvio();
    expect(tela.opcao(1, 1).checked).toBe(true);
    expect(tela.grupo(1).textContent).toContain('Não foi gravada');
    expect(tela.grupo(1).textContent).toContain('O que está gravado: sem marcação.');
  });

  it('concluído em outro lugar, relê, para de gravar e continua mostrando o não gravado', async () => {
    await tela.recusar(await enviarOPrimeiro(), 409, {
      code: 'uniplus.selecao.pre_analise.ja_concluida',
      detail: 'A pré-análise já foi concluída.',
    });
    await tela.responder(comItens({ situacao: SituacaoDoCadastroCodigo.CONCLUIDA }));
    await tela.aguardarOEnvio();

    tela.semEnvio();
    expect(tela.opcao(0, 0).checked).toBe(true);
    expect(tela.grupo(0).textContent).toContain('A pré-análise já foi concluída.');
  });

  it('a recusa que não aponta item enviado faz falhar o envio inteiro', async () => {
    await tela.recusar(await enviarOPrimeiro(), 422, {
      errors: [{ field: 'marcacoes[7]', code: 'x', message: 'Item estranho.' }],
    });
    await tela.responder(comItens());
    await tela.aguardarOEnvio();

    tela.semEnvio();
    expect(tela.grupo(0).textContent).toContain('Item estranho.');
  });

  it('perdido o acesso durante o envio, guarda o que a pessoa escreveu', async () => {
    await tela.recusar(await enviarOPrimeiro(), 403, { code: 'uniplus.auth.sem_permissao' });
    await tela.recusar(tela.pedidoDoCadastro(), 403, {});
    await tela.aguardarOEnvio();

    tela.semEnvio();
    expect(tela.todos('fieldset')).toHaveLength(0);
    expect(tela.gravacao().marcacoes.porGravar()).toEqual({ c1: 'ATENDIDO' });
  });

  it('retirado o cadastro por outra ação, para o envio marcado e guarda o que foi escrito', async () => {
    await tela.abrir();
    await tela.marcar(0);
    tela.leitura().retirar({ titulo: 'Não foi registrado', mensagens: [] });
    await tela.assentar();
    await tela.aguardarOEnvio();

    tela.semEnvio();
    expect(tela.gravacao().marcacoes.porGravar()).toEqual({ c1: 'ATENDIDO' });
  });

  it('mandado gravar durante uma leitura, envia ao fim dela e só então diz que gravou', async () => {
    await tela.recusar(await enviarOPrimeiro(), 412, {});
    await tela.clicar('Gravar o que falta');
    tela.semEnvio();
    expect(tela.texto()).toContain('Gravando o que falta.');

    await tela.responder(comItens(), '"2"');
    await tela.aguardarOEnvio();
    const pedido = tela.envio();
    expect(pedido.request.headers.get('If-Match')).toBe('"2"');
    expect(tela.texto()).not.toContain('O que faltava foi gravado.');
    await tela.gravado(pedido);

    expect(tela.texto()).toContain('O que faltava foi gravado.');
  });

  it('a leitura começada antes do fim do envio não desfaz o que ele gravou', async () => {
    const pedido = await enviarOPrimeiro();
    tela.leitura().reler();
    await tela.assentar();
    const vencida = tela.pedidoDoCadastro();
    await tela.gravado(pedido, 'v1');

    expect(vencida.cancelled).toBe(true);
    await tela.responder(comPrimeiroGravado('v1'));
    expect(tela.gravacao().versaoDasMarcacoes()).toBe('v1');
    expect(tela.grupo(0).textContent).toContain('Gravada.');
  });

  it('sem resposta na marcação da pessoa, o item não afirma que não gravou', async () => {
    const pedido = await enviarOPrimeiro();
    await tela.semResposta(pedido);

    expect(tela.grupo(0).textContent).toContain('Sem resposta do servidor.');
    expect(tela.grupo(0).textContent).toContain('Antes desta mudança: sem marcação.');
    expect(tela.grupo(0).textContent).not.toContain('Não foi gravada');

    await tela.responder(comItens());
    await tela.aguardarOEnvio();
    tela.semEnvio();
  });

  it('5xx sem resposta legível na marcação, o item não afirma que não gravou', async () => {
    const pedido = await enviarOPrimeiro();
    pedido.flush(null, { status: 503, statusText: 'Service Unavailable' });
    await tela.assentar();

    expect(tela.grupo(0).textContent).toContain('Sem resposta do servidor.');
    expect(tela.grupo(0).textContent).not.toContain('Não foi gravada');

    await tela.responder(comItens());
    await tela.aguardarOEnvio();
    tela.semEnvio();
  });
});
