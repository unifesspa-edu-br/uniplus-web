import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { item } from '../cadastro/cadastro.testing';
import {
  BOTAO_DA_RENDA,
  HABILITACAO,
  ILEGIVEL,
  TelaDaPreAnalise,
  URL_DO_RASCUNHO,
  cadastroComPedido,
  cadastroEmPreAnalise,
  confirmarSaida,
  preAnalise,
  preAnaliseComPrazoVencido,
} from './pre-analise.testing';

const RENDA = 'Comprovante de renda';
const BOTAO_DO_DADO = 'Pedir reenvio: Renda mensal, Integrante 1';
describe('pedido de reenvio na pré-análise', () => {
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

  it('mostra inteiro o motivo longo escolhido no pedido', async () => {
    const descricao = 'Documento com informações que precisam ser conferidas novamente pela banca.';
    await tela.abrir(
      cadastroEmPreAnalise({ preAnalise: preAnalise({ motivos: [{ ...ILEGIVEL, descricao }] }) }),
    );

    await tela.clicar(BOTAO_DA_RENDA);

    expect(tela.campoDoMotivo().selectedOptions[0]?.textContent?.trim()).toBe(descricao);
    expect(tela.motivoDo(tela.campoDoMotivo())).toContain(descricao);
  });

  it('sem motivo escolhido, aponta o campo e não grava', async () => {
    await tela.abrir();

    await tela.pedirReenvio(BOTAO_DA_RENDA, 'Ilegível.', '');

    expect(tela.campoDoMotivo().getAttribute('aria-invalid')).toBe('true');
    expect(tela.motivoDo(tela.campoDoMotivo())).toContain('Escolha o motivo');
    expect(document.activeElement).toBe(tela.campoDoMotivo());
    semEnvio();
  });

  it('junto do campo, orienta o que corrigir e diz que a pessoa candidata verá o texto', async () => {
    await tela.abrir();

    await tela.clicar(BOTAO_DA_RENDA);

    const orientacao = tela.motivoDo(tela.campoDaExplicacao());
    expect(orientacao).toContain('envie outra foto');
    expect(orientacao).toContain('A pessoa candidata verá este texto.');
    expect(orientacao).toContain('0 de 500 caracteres');
  });

  it('recusa no campo a explicação acima do limite', async () => {
    await tela.abrir();

    await tela.pedirReenvio(BOTAO_DA_RENDA, 'x'.repeat(501));

    expect(tela.motivoDo(tela.campoDaExplicacao())).toContain('Use no máximo 500 caracteres.');
    semEnvio();
  });

  it('grava na hora, fecha a janela só depois de gravado e mostra o pedido', async () => {
    await tela.abrir();

    await tela.pedirReenvio(BOTAO_DA_RENDA, '  Página cortada.  ');

    const pedido = envio();
    expect(pedido.request.headers.get('If-Match')).toBe('"1"');
    expect(pedido.request.body).toEqual({
      pedidos: [{ exigenciaId: 'x1', motivoId: 'm1', explicacao: 'Página cortada.' }],
    });
    expect(aberto()).toBe(true);
    expect(dialogo().textContent).toContain('Gravando o pedido.');
    await tela.gravarRascunho('v1', pedido);

    expect(aberto()).toBe(false);
    const area = tela.pedidoDo(RENDA).textContent;
    expect(area).toContain('Gravado.');
    expect(area).toContain('Documento ilegível');
    expect(area).toContain('Página cortada.');
    expect(tela.texto()).toContain(`Pedido de reenvio gravado: ${RENDA}.`);
  });

  it('com um só motivo no edital, já vem escolhido, e a explicação pode faltar', async () => {
    await tela.abrir(cadastroEmPreAnalise({ preAnalise: preAnalise({ motivos: [ILEGIVEL] }) }));

    await tela.clicar(BOTAO_DA_RENDA);
    semEnvio();
    await tela.clicar('Gravar pedido');

    const pedido = envio();
    expect(pedido.request.body).toEqual({ pedidos: [{ exigenciaId: 'x1', motivoId: 'm1' }] });
    await tela.gravarRascunho('v1', pedido);
  });

  it('o pedido do dado usa o formulário da seção e identifica a pessoa da família', async () => {
    await tela.abrir();

    await tela.pedirReenvio(BOTAO_DO_DADO, 'Confira o valor.');

    const pedido = envio();
    expect(pedido.request.body.pedidos).toEqual([
      {
        dadoCodigo: 'RENDA_MEMBRO',
        ocorrenciaId: 'membro-2',
        motivoId: 'm1',
        explicacao: 'Confira o valor.',
      },
    ]);
    await tela.gravarRascunho('v1', pedido);
  });

  it('alterar abre a janela preenchida e substitui o pedido do item', async () => {
    await tela.abrir(cadastroComPedido());

    await tela.clicar(`Alterar pedido de reenvio: ${RENDA}`);
    expect(tela.campoDoMotivo().value).toBe('m1');
    expect(tela.campoDaExplicacao().value).toBe('Página cortada.');
    await tela.escolher(tela.campoDoMotivo(), 'm2');
    await tela.clicar('Gravar pedido');

    const pedido = envio();
    expect(pedido.request.body).toEqual({
      versaoDasMarcacoes: 'v1',
      pedidos: [{ exigenciaId: 'x1', motivoId: 'm2', explicacao: 'Página cortada.' }],
    });
    await tela.gravarRascunho('v2', pedido);
    expect(tela.pedidoDo(RENDA).textContent).toContain('Documento incompleto');
  });

  it('retirar pede confirmação, envia a retirada e mantém o foco na área do pedido', async () => {
    await tela.abrir(cadastroComPedido());

    await tela.clicar(`Retirar pedido de reenvio: ${RENDA}`);
    semEnvio();
    await tela.clicar('Retirar pedido');

    const pedido = envio();
    expect(pedido.request.body).toEqual({
      versaoDasMarcacoes: 'v1',
      pedidosRetirados: [{ exigenciaId: 'x1' }],
    });
    expect(tela.pedidoDo(RENDA).contains(document.activeElement)).toBe(true);
    await tela.gravarRascunho('v2', pedido);
    expect(tela.botao(BOTAO_DA_RENDA)).toBeTruthy();
  });

  it('retirado durante o envio, a retirada segue no envio seguinte', async () => {
    await tela.abrir();
    await tela.pedirReenvio(BOTAO_DA_RENDA, 'Ilegível.');
    const primeiro = envio();
    await tela.clicar('Fechar');

    await tela.clicar(`Retirar pedido de reenvio: ${RENDA}`);
    await tela.clicar('Retirar pedido');
    await tela.gravarRascunho('v1', primeiro);
    await tela.aguardarAsMarcacoes();

    const segundo = envio();
    expect(segundo.request.body.pedidosRetirados).toEqual([{ exigenciaId: 'x1' }]);
    await tela.gravarRascunho('v2', segundo);
  });

  it('o pedido gravado com prazo encerrado só pode ser retirado, e a tela avisa', async () => {
    await tela.abrir(
      cadastroComPedido({ prazoEncerrado: true }, { preAnalise: preAnaliseComPrazoVencido() }),
    );

    const area = tela.pedidoDo(RENDA);
    expect(area.textContent).toContain('Este pedido não será entregue: o prazo terminou.');
    const botoes = Array.from(area.querySelectorAll('.btn--sm'));
    expect(botoes.map((botao) => botao.textContent?.trim())).toEqual(['Retirar']);
  });

  it('o prazo de cada formulário vale só para os itens dele', async () => {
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

    expect(tela.documento(RENDA).textContent).toContain('O prazo para reenviar terminou em');
    expect(() => tela.botao(BOTAO_DA_RENDA)).toThrow();
    expect(tela.botao(BOTAO_DO_DADO)).toBeTruthy();
  });

  it('sem motivo no edital, o botão continua no teclado, diz por quê e não abre', async () => {
    await tela.abrir(cadastroEmPreAnalise({ preAnalise: preAnalise({ motivos: [] }) }));

    const botao = tela.botao(BOTAO_DA_RENDA);
    await tela.clicar(BOTAO_DA_RENDA);

    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(tela.motivoDo(botao)).toBe(
      'O edital não traz motivo para pedir reenvio. Você pode concluir sem pedido.',
    );
    expect(aberto()).toBe(false);
  });

  it('não oferece pedido no item sem formulário', async () => {
    await tela.abrir(cadastroEmPreAnalise({ itens: [item()] }));

    expect(tela.documento(RENDA).textContent).not.toContain('Pedir reenvio');
  });

  it('pede confirmação para sair com texto escrito e não a pede sem nada a perder', async () => {
    await tela.abrir(cadastroComPedido());
    confirmarSaida.mockClear();
    const pagina = tela.fixture.componentInstance;

    expect(pagina.confirmarSaida()).toBe(true);
    await tela.clicar(`Alterar pedido de reenvio: ${RENDA}`);
    expect(pagina.confirmarSaida()).toBe(true);
    expect(confirmarSaida).not.toHaveBeenCalled();
    await tela.escrever(tela.campoDaExplicacao(), 'Outro texto.');
    pagina.confirmarSaida();

    expect(confirmarSaida).toHaveBeenCalledOnce();
  });
});
