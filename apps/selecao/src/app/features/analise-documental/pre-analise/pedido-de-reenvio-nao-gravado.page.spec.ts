import { RespostaDaConferenciaCodigo } from '@uniplus/shared-data/selecao';
import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  BOTAO_DA_RENDA,
  TelaDaPreAnalise,
  URL_DO_RASCUNHO,
  cadastroComPedido,
  cadastroEmPreAnalise,
  confirmarSaida,
  preAnaliseComPrazoVencido,
} from './pre-analise.testing';

const RENDA = 'Comprovante de renda';

describe('pedido de reenvio que não foi gravado', () => {
  let tela: TelaDaPreAnalise;

  beforeEach(() => {
    ligarRelogioControlado();
    tela = new TelaDaPreAnalise();
  });

  afterEach(() => {
    try {
      tela.desmontar();
    } finally {
      vi.useRealTimers();
    }
  });

  const dialogo = () => tela.um('sel-pedir-reenvio-dialog');
  const aberto = () => tela.um<HTMLDialogElement>('sel-pedir-reenvio-dialog dialog').open;
  const envio = () => tela.unicoPedido(URL_DO_RASCUNHO);
  const semEnvio = () => tela.http.expectNone(URL_DO_RASCUNHO);

  it('recusado o pedido, a janela fica aberta com o motivo, que some do texto novo', async () => {
    await tela.abrir();
    await tela.pedirReenvio(BOTAO_DA_RENDA, 'Ilegível.');

    await tela.recusar(envio(), 422, {
      errors: [{ field: 'pedidos[0].explicacao', code: 'x', message: 'Texto inválido.' }],
    });
    await tela.responder(cadastroEmPreAnalise());

    expect(aberto()).toBe(true);
    expect(dialogo().querySelector('[data-recusa-geral]')).toBeNull();
    expect(dialogo().textContent).toContain('Texto inválido.');
    expect(tela.campoDaExplicacao().getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(tela.campoDaExplicacao());
    await tela.escrever(tela.campoDaExplicacao(), 'Página cortada.');
    expect(dialogo().textContent).not.toContain('Texto inválido.');
    await tela.clicar('Gravar pedido');
    await tela.gravarRascunho('v1', envio());
    expect(aberto()).toBe(false);
  });

  const tituloDoAviso = () => dialogo().querySelector('.alert__title')?.textContent?.trim();

  it('sem resposta, o aviso não afirma que o pedido deixou de ser gravado', async () => {
    await tela.abrir();
    await tela.pedirReenvio(BOTAO_DA_RENDA, 'Ilegível.');

    envio().error(new ProgressEvent('error'), { status: 0, statusText: '' });
    await tela.assentar();
    await tela.responder(cadastroEmPreAnalise());

    expect(tituloDoAviso()).toBe('Sem resposta do servidor');
  });

  it('recusado sem campo, o aviso diz que o pedido não foi gravado', async () => {
    await tela.abrir();
    await tela.pedirReenvio(BOTAO_DA_RENDA, 'Ilegível.');

    await tela.recusar(envio(), 422, { title: 'O cadastro não aceita pedidos agora.' });
    await tela.responder(cadastroEmPreAnalise());

    expect(tituloDoAviso()).toBe('O pedido não foi gravado');
  });

  it('mudada a explicação durante o envio recusado, o motivo não passa para ela', async () => {
    await tela.abrir();
    await tela.pedirReenvio(BOTAO_DA_RENDA, 'Ilegível.');
    const primeiro = envio();
    await tela.escrever(tela.campoDaExplicacao(), 'Página cortada.');
    await tela.clicar('Gravar pedido');
    semEnvio();

    await tela.recusar(primeiro, 422, {
      errors: [{ field: 'pedidos[0]', code: 'x', message: 'Texto inválido.' }],
    });
    await tela.responder(cadastroEmPreAnalise());
    await tela.aguardarAsMarcacoes();

    expect(dialogo().textContent).not.toContain('Texto inválido.');
    const segundo = envio();
    expect(segundo.request.body.pedidos[0].explicacao).toBe('Página cortada.');
    await tela.gravarRascunho('v1', segundo);
    expect(aberto()).toBe(false);
  });

  it('não mostra a recusa da alteração descartada ao abrir o pedido gravado', async () => {
    await tela.abrir(cadastroComPedido());
    await tela.clicar(`Alterar pedido de reenvio: ${RENDA}`);
    await tela.escrever(tela.campoDaExplicacao(), 'Texto recusado.');
    await tela.clicar('Gravar pedido');
    await tela.recusar(envio(), 422, {
      errors: [{ field: 'pedidos[0].explicacao', code: 'x', message: 'Texto inválido.' }],
    });
    await tela.responder(cadastroComPedido());
    expect(dialogo().textContent).toContain('Texto inválido.');
    await tela.clicar('Cancelar');
    await tela.clicar(`Descartar alteração do pedido de reenvio: ${RENDA}`);
    await tela.clicar(`Alterar pedido de reenvio: ${RENDA}`);
    expect(tela.campoDaExplicacao().value).toBe('Página cortada.');
    expect(dialogo().textContent).not.toContain('Texto inválido.');
  });

  it('na recusa mista, falha só o pedido apontado e a marcação é gravada', async () => {
    await tela.abrir();
    await tela.marcar(0);
    await tela.pedirReenvio(BOTAO_DA_RENDA, 'Ilegível.');

    await tela.recusar(envio(), 422, {
      errors: [{ field: 'pedidos[0]', code: 'x', message: 'Item desconhecido.' }],
    });
    await tela.responder(cadastroEmPreAnalise());
    await tela.aguardarAsMarcacoes();

    const restante = envio();
    expect(restante.request.body).toEqual({
      marcacoes: [{ chave: 'c1', resposta: RespostaDaConferenciaCodigo.ATENDIDO }],
    });
    await tela.gravarRascunho('v1', restante);
    expect(tela.pedidoDo(RENDA).textContent).toContain('Ainda não gravado: Item desconhecido.');
  });

  it('sem resposta, a janela fecha se a leitura mostra que o pedido foi gravado', async () => {
    await tela.abrir();
    await tela.pedirReenvio(BOTAO_DA_RENDA, 'Página cortada.');

    envio().error(new ProgressEvent('error'), { status: 0, statusText: '' });
    await tela.assentar();
    expect(aberto()).toBe(true);
    await tela.responder(cadastroComPedido());

    expect(aberto()).toBe(false);
    await tela.aguardarAsMarcacoes();
    semEnvio();
  });

  it('mudado em outra aba, mostra o escrito aqui ao lado do gravado e espera a pessoa', async () => {
    await tela.abrir();
    await tela.pedirReenvio(BOTAO_DA_RENDA, 'Ilegível.', 'm2');
    await tela.recusar(envio(), 409, {
      code: 'uniplus.selecao.conferencia_da_banca.alterada_em_outra_aba',
    });
    await tela.responder(cadastroComPedido({}, {}));
    await tela.clicar('Cancelar');
    await tela.aguardarAsMarcacoes();

    semEnvio();
    const area = tela.pedidoDo(RENDA);
    expect(area.textContent).toContain('Motivo (escrito aqui)');
    expect(area.textContent).toContain('Ilegível.');
    expect(area.textContent).toContain('Motivo (gravado)');
    expect(area.textContent).toContain('Página cortada.');
    await tela.clicar(`Descartar alteração do pedido de reenvio: ${RENDA}`);
    expect(area.textContent).toContain('Gravado.');
    expect(area.textContent).not.toContain('Ilegível.');
  });

  it('com o prazo vencido durante o uso, mostra a recusa e não deixa gravar de novo', async () => {
    await tela.abrir();
    await tela.pedirReenvio(BOTAO_DA_RENDA, 'Ilegível.');

    await tela.recusar(envio(), 422, {
      errors: [
        {
          field: 'pedidos[0]',
          code: 'uniplus.selecao.pre_analise.prazo_encerrado',
          message: 'O prazo terminou.',
        },
      ],
    });
    await tela.responder(cadastroEmPreAnalise({ preAnalise: preAnaliseComPrazoVencido() }));

    expect(dialogo().textContent).toContain('O prazo terminou.');
    const gravar = tela.botao('Gravar pedido');
    expect(tela.motivoDo(gravar)).toContain('O prazo para reenviar terminou em 05/02/2027');
    await tela.clicar('Gravar pedido');
    semEnvio();
    expect(tela.texto()).not.toContain('Pedir reenvio: ');
  });

  it('perdido o acesso, tira os dados e deixa para copiar o que não foi gravado', async () => {
    await tela.abrir();
    await tela.marcar(0);
    await tela.pedirReenvio(BOTAO_DA_RENDA, 'Ilegível.');

    await tela.recusar(envio(), 404, { code: 'uniplus.selecao.avaliacao.nao_encontrada' });

    expect(tela.todos('article')).toHaveLength(0);
    const textos = tela.um('sel-textos-nao-gravados').textContent;
    expect(textos).toContain(`Pedido de reenvio: ${RENDA}`);
    expect(textos).toContain('Documento ilegível');
    expect(textos).toContain('Ilegível.');
    expect(textos).toContain('Documento legível: Atendido');
    confirmarSaida.mockClear();
    tela.fixture.componentInstance.confirmarSaida();
    expect(confirmarSaida).toHaveBeenCalledOnce();
  });

  it('perdido o acesso com a janela aberta, deixa para copiar o que só estava nela', async () => {
    await tela.abrir();
    await tela.marcar(0);
    await tela.aguardarAsMarcacoes();
    await tela.clicar(BOTAO_DA_RENDA);
    await tela.escrever(tela.campoDaExplicacao(), 'Falta o verso.');

    await tela.recusar(envio(), 403, {});
    await tela.recusar(tela.pedidoDoCadastro(), 403, {});

    expect(tela.um('sel-textos-nao-gravados').textContent).toContain('Falta o verso.');
  });
});
