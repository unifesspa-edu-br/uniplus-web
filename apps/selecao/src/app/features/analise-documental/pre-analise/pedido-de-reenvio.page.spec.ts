import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { item } from '../cadastro/cadastro.testing';
import {
  BOTAO_DA_RENDA,
  HABILITACAO,
  confirmarSaida,
  TelaDaPreAnalise,
  URL_DOS_PEDIDOS,
  cadastroEmPreAnalise,
  preAnalise,
} from './pre-analise.testing';

const PRAZO_ENCERRADO = 'uniplus.selecao.pre_analise.prazo_encerrado';
const REGISTRADO = { pedidoId: 'p1', itens: [{ itemDoPedidoId: 'ip1' }] };

describe('pedido de reenvio na pré-análise', () => {
  let tela: TelaDaPreAnalise;

  beforeEach(() => {
    ligarRelogioControlado();
    tela = new TelaDaPreAnalise();
  });

  afterEach(() => {
    tela.desmontar();
    vi.useRealTimers();
  });

  const dialogo = () => tela.um('sel-pedir-reenvio-dialog');
  const pedido = () => tela.unicoPedido(URL_DOS_PEDIDOS);

  it.each([
    ['', 'Escreva o que a pessoa candidata precisa corrigir.'],
    ['   \n ', 'Escreva o que a pessoa candidata precisa corrigir.'],
    ['x'.repeat(501), 'Use no máximo 500 caracteres.'],
  ])('recusa no campo a explicação %j sem enviar', async (explicacao, mensagem) => {
    await tela.abrir();

    await tela.pedirReenvio(BOTAO_DA_RENDA, explicacao);

    expect(dialogo().textContent).toContain(mensagem);
    expect(tela.campoDaExplicacao().getAttribute('aria-invalid')).toBe('true');
    expect(tela.motivoDo(tela.campoDaExplicacao())).toContain(mensagem);
    tela.http.expectNone(URL_DOS_PEDIDOS);
  });

  it('registra o pedido do documento e mostra o pedido com o prazo', async () => {
    await tela.abrir();

    await tela.pedirReenvio(BOTAO_DA_RENDA, '  Arquivo ilegível.  ');
    const envio = pedido();

    expect(envio.request.headers.get('If-Match')).toBe('"1"');
    expect(envio.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    expect(envio.request.body).toEqual({
      formularioCodigo: 'HABILITACAO',
      itens: [{ exigenciaId: 'x1', explicacao: 'Arquivo ilegível.' }],
    });
    await tela.aceitar(envio, REGISTRADO);
    const feito = {
      itemDoPedidoId: 'ip1',
      explicacao: 'Arquivo ilegível.',
      pedidoEm: '2027-02-01T12:00:00Z',
    };
    await tela.responder(
      cadastroEmPreAnalise({
        itens: [item({ formularioCodigo: 'HABILITACAO', pedidosDeReenvio: [feito] })],
      }),
      '"2"',
    );

    const cartao = tela.documento('Comprovante de renda').textContent;
    expect(cartao).toContain('Arquivo ilegível.');
    expect(cartao).toContain('Ainda sem reenvio.');
    expect(cartao).toContain('Pode ser reenviado até 05/02/2027');
    expect(tela.texto()).toContain('Pedido de reenvio registrado: Comprovante de renda.');
  });

  it('pede o reenvio de um dado com a pessoa da família a que pertence', async () => {
    await tela.abrir();

    await tela.pedirReenvio('Pedir reenvio: Renda mensal, Integrante 1', 'Confira o valor.');
    const envio = pedido();

    expect(envio.request.body).toEqual({
      formularioCodigo: 'HABILITACAO',
      itens: [
        { dadoCodigo: 'RENDA_MEMBRO', ocorrenciaId: 'membro-2', explicacao: 'Confira o valor.' },
      ],
    });
    await tela.aceitar(envio, REGISTRADO);
    await tela.responder(cadastroEmPreAnalise());
  });

  it('pede a exigência sem arquivo, com a pessoa da família a que pertence', async () => {
    const semArquivo = item({
      itemId: undefined,
      pessoa: { ocorrenciaId: 'membro-2', rotulo: 'Integrante 1' },
      arquivos: [],
      formularioCodigo: 'HABILITACAO',
    });
    await tela.abrir(cadastroEmPreAnalise({ itens: [semArquivo] }));

    await tela.pedirReenvio(`${BOTAO_DA_RENDA}, Integrante 1`, 'Envie o comprovante.');
    const envio = pedido();

    expect(envio.request.body.itens).toEqual([
      { exigenciaId: 'x1', ocorrenciaId: 'membro-2', explicacao: 'Envie o comprovante.' },
    ]);
    await tela.aceitar(envio, REGISTRADO);
    await tela.responder(cadastroEmPreAnalise());
  });

  it('o prazo de cada formulário vale só para os pontos dele', async () => {
    const socioeconomico = {
      formularioCodigo: 'SOCIO',
      titulo: 'Questionário',
      fimDoPrazo: '2027-02-02T15:00:00Z',
      prazoEncerrado: true,
    };
    await tela.abrir(
      cadastroEmPreAnalise({
        itens: [item({ formularioCodigo: 'SOCIO' })],
        preAnalise: preAnalise({ formularios: [HABILITACAO, socioeconomico] }),
      }),
    );

    const cartao = tela.documento('Comprovante de renda').textContent;
    expect(cartao).toContain('O prazo para reenviar terminou em 02/02/2027');
    expect(() => tela.botao(BOTAO_DA_RENDA)).toThrow();
    expect(tela.botao('Pedir reenvio: Renda mensal, Integrante 1')).toBeTruthy();
    expect(tela.texto()).toContain('Envio e reenvio encerrados em (Questionário)');
    expect(tela.texto()).toContain('pode enviar e reenviar até (formulário 1)');
  });

  it.each([
    ['formulário', { formularioCodigo: 'HABILITACAO' }],
    ['dado', { dadoCodigo: 'RENDA_MEMBRO', ocorrenciaId: 'membro-2' }],
  ])('o impedimento do %s alcança o dado a que se refere', async (_alvo, alvo) => {
    await tela.abrir(
      cadastroEmPreAnalise({
        preAnalise: preAnalise({
          impedimentosDoPedido: [{ codigo: 'x', mensagem: 'Já foi pedido.', ...alvo }],
        }),
      }),
    );

    const botao = tela.botao('Pedir reenvio: Renda mensal, Integrante 1');
    expect(tela.motivoDo(botao)).toBe('Já foi pedido.');
  });

  it('não oferece pedido no item sem formulário', async () => {
    await tela.abrir(cadastroEmPreAnalise({ itens: [item()] }));

    expect(tela.documento('Comprovante de renda').textContent).not.toContain('Pedir reenvio');
  });

  it('um duplo clique envia um só pedido', async () => {
    await tela.abrir();
    await tela.clicar(BOTAO_DA_RENDA);
    await tela.escrever(tela.campoDaExplicacao(), 'Ilegível.');

    tela.botao('Registrar pedido').click();
    tela.botao('Registrar pedido').click();
    await tela.assentar();

    await tela.aceitar(pedido(), REGISTRADO);
    await tela.responder(cadastroEmPreAnalise());
  });

  it('sem resposta, repete o mesmo pedido com a mesma chave', async () => {
    await tela.abrir();
    await tela.pedirReenvio(BOTAO_DA_RENDA, 'Ilegível.');
    const primeiro = pedido();
    const chave = primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN);

    primeiro.error(new ProgressEvent('error'), { status: 0, statusText: '' });
    await tela.assentar();
    await tela.clicar('Repetir envio');
    const repetido = pedido();

    expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(chave);
    expect(repetido.request.body).toEqual(primeiro.request.body);
    await tela.aceitar(repetido, REGISTRADO);
    await tela.responder(cadastroEmPreAnalise());
  });

  it('mostra no campo a recusa do texto feita pela API', async () => {
    await tela.abrir();
    await tela.pedirReenvio(BOTAO_DA_RENDA, 'Ilegível.');

    await tela.recusar(pedido(), 422, {
      errors: [
        { code: 'uniplus.selecao.pedido_de_reenvio.texto_invalido', message: 'Texto inválido.' },
        { code: 'uniplus.selecao.pedido_de_reenvio.item_desconhecido', message: 'Item estranho.' },
      ],
    });

    expect(tela.motivoDo(tela.campoDaExplicacao())).toContain('Texto inválido.');
    expect(dialogo().textContent).toContain('Item estranho.');
  });

  it('com o cadastro mudado, explica, lê de novo e conserva o texto escrito', async () => {
    await tela.abrir();
    await tela.pedirReenvio(BOTAO_DA_RENDA, 'Ilegível.');

    await tela.recusar(pedido(), 412, { code: 'uniplus.selecao.avaliacao.precondicao_falhou' });
    await tela.responder(cadastroEmPreAnalise(), '"2"');

    expect(dialogo().textContent).toContain('O cadastro mudou depois que você o abriu.');
    expect(tela.campoDaExplicacao().value).toBe('Ilegível.');
    expect(document.activeElement?.hasAttribute('data-recusa-geral')).toBe(true);
    await tela.clicar('Registrar pedido');
    const novo = pedido();
    expect(novo.request.headers.get('If-Match')).toBe('"2"');
    await tela.aceitar(novo, REGISTRADO);
    await tela.responder(cadastroEmPreAnalise());
  });

  it('com o prazo vencido durante o uso, mostra a recusa e deixa de oferecer o pedido', async () => {
    await tela.abrir();
    await tela.pedirReenvio(BOTAO_DA_RENDA, 'Ilegível.');

    await tela.recusar(pedido(), 422, { code: PRAZO_ENCERRADO, detail: 'O prazo terminou.' });
    const impedimento = { codigo: PRAZO_ENCERRADO, mensagem: 'O prazo do formulário terminou.' };
    await tela.responder(
      cadastroEmPreAnalise({
        preAnalise: preAnalise({
          formularios: [{ ...HABILITACAO, prazoEncerrado: true }],
          podeRegistrarPedido: false,
          impedimentosDoPedido: [impedimento],
        }),
      }),
    );

    expect(dialogo().textContent).toContain('O prazo para reenviar terminou em 05/02/2027');
    expect(dialogo().textContent).not.toContain('pode reenviar até');
    const registrar = tela.botao('Registrar pedido');
    expect(registrar.getAttribute('aria-disabled')).toBe('true');
    expect(tela.motivoDo(registrar)).toContain('O prazo para reenviar terminou em');
    await tela.clicar('Registrar pedido');
    tela.http.expectNone(URL_DOS_PEDIDOS);
    expect(dialogo().textContent).toContain('O prazo terminou.');
    expect(tela.texto()).toContain('O prazo do formulário terminou.');
    expect(tela.texto()).not.toContain('Pedir reenvio: ');
    expect(tela.todos('sel-pedidos-do-ponto button')).toHaveLength(0);
  });

  it('impedido, o botão continua no teclado, diz o motivo e não abre o diálogo', async () => {
    const motivo = 'A pré-análise já foi concluída.';
    await tela.abrir(
      cadastroEmPreAnalise({
        preAnalise: preAnalise({
          podeRegistrarPedido: false,
          impedimentosDoPedido: [{ codigo: 'x', mensagem: motivo }],
        }),
      }),
    );

    const botao = tela.botao(BOTAO_DA_RENDA);
    await tela.clicar(BOTAO_DA_RENDA);

    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(tela.motivoDo(botao)).toBe(motivo);
    expect(tela.um<HTMLDialogElement>('sel-pedir-reenvio-dialog dialog').open).toBe(false);
  });

  it('o impedimento de um documento vale só para ele', async () => {
    await tela.abrir(
      cadastroEmPreAnalise({
        preAnalise: preAnalise({
          impedimentosDoPedido: [{ codigo: 'x', mensagem: 'Já foi pedido.', exigenciaId: 'x1' }],
        }),
      }),
    );

    expect(tela.motivoDo(tela.botao(BOTAO_DA_RENDA))).toBe('Já foi pedido.');
    const outro = tela.botao('Pedir reenvio: Renda mensal, Integrante 1');
    expect(outro.getAttribute('aria-disabled')).toBeNull();
  });

  it('o prazo vencido de um documento não tira o pedido dos outros', async () => {
    await tela.abrir(
      cadastroEmPreAnalise({
        preAnalise: preAnalise({
          impedimentosDoPedido: [
            { codigo: PRAZO_ENCERRADO, mensagem: 'Encerrado.', exigenciaId: 'x1' },
          ],
        }),
      }),
    );

    expect(() => tela.botao(BOTAO_DA_RENDA)).toThrow();
    expect(tela.botao('Pedir reenvio: Renda mensal, Integrante 1')).toBeTruthy();
  });

  it('perdido o acesso, tira os dados e mostra o texto que não foi registrado', async () => {
    await tela.abrir();
    await tela.pedirReenvio(BOTAO_DA_RENDA, 'Ilegível.');

    await tela.recusar(pedido(), 404, { code: 'uniplus.selecao.avaliacao.nao_encontrada' });

    expect(tela.todos('article')).toHaveLength(0);
    expect(tela.texto()).toContain('O pedido não foi registrado');
    expect(tela.um('sel-texto-do-pedido-nao-enviado').textContent).toContain('Ilegível.');
  });

  it('pede confirmação para sair com texto escrito e não a pede sem nada a perder', async () => {
    await tela.abrir();
    confirmarSaida.mockClear();
    const pagina = tela.fixture.componentInstance;

    expect(pagina.confirmarSaida()).toBe(true);
    expect(confirmarSaida).not.toHaveBeenCalled();
    await tela.clicar(BOTAO_DA_RENDA);
    await tela.escrever(tela.campoDaExplicacao(), 'Ilegível.');
    pagina.confirmarSaida();

    expect(confirmarSaida).toHaveBeenCalledOnce();
  });
});
