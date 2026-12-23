import { afterEach, describe, expect, it } from 'vitest';
import {
  type ItemDoPedidoDeReenvioDto,
  SituacaoDoItemDoPedidoCodigo as Codigo,
} from '@uniplus/shared-data/selecao';

import { comEnderecoSoNaModalidade, recusaDaApi } from '../convocacao.testing';
import { documentosDaFase } from '../documentos-da-convocacao.testing';
import { COM_ARQUIVO, PaginaDeReenvio, reciboDoReenvio } from './pagina-de-reenvio.testing';
import { FIM_POR_EXTENSO, umItem, umPedido } from './pedidos-de-reenvio.testing';
import {
  CONTATO,
  EXPLICACAO_DO_DADO,
  NASCIMENTO,
  RENDA_DE_JOAO,
  RENDA_DE_MARIA,
  campo,
  comDadosNaRevisao,
  comDadoOpcional,
  comNomeDesatualizado,
  descricoesDe,
  responder,
  umDado,
} from './reenvio-de-dados.testing';

const DA_MARIA = 'Renda, Maria Marli';
const DO_JOAO = 'Renda, João Bento';
const NA_SITUACAO = (item: ItemDoPedidoDeReenvioDto, codigo: Codigo): ItemDoPedidoDeReenvioDto => ({
  ...item,
  situacao: { codigo, rotulo: 'Rótulo da API' },
});

describe('Reenvio de dados pedidos', () => {
  let tela: PaginaDeReenvio;
  const abrir = async (
    itens: readonly ItemDoPedidoDeReenvioDto[],
    aberto = comDadosNaRevisao(1),
  ): Promise<void> => {
    tela = await PaginaDeReenvio.abrir([umPedido({ itens })], aberto);
  };
  const alertas = (): string[] => tela.textos('ptl-item-pedido ui-alert .alert__body');

  afterEach(() => tela.encerrar());

  it('mostra o campo com a resposta gravada, descrito pelo texto do pedido', async () => {
    await abrir([NASCIMENTO]);

    const nascimento = campo(tela, 'Data de nascimento');

    expect(nascimento.value).toBe('1970-02-02');
    expect(nascimento.type).toBe('date');
    expect(descricoesDe(nascimento)[0]).toBe(EXPLICACAO_DO_DADO);
    expect(tela.motivo()).toBe('Para reenviar, mude a resposta de pelo menos um item.');
    await tela.clicar(tela.reenviar());
    tela.semPedidoDeReenvio();
  });

  it('muda a resposta, avisa que ainda não vale e reenvia o valor com a versão lida', async () => {
    await abrir([NASCIMENTO]);

    await responder(tela, 'Data de nascimento', '1971-03-04');

    expect(alertas()).toEqual([
      `Resposta nova, mas ainda não reenviada Ela só vale se você reenviar este pedido até ${FIM_POR_EXTENSO}.`,
    ]);
    expect(tela.motivo()).toBe('');
    await tela.clicar(tela.reenviar());
    const pedido = tela.pedidoDeReenvio();
    expect(pedido.request.body).toEqual({
      itens: [{ itemDoPedidoId: 'item-1', resposta: '1971-03-04' }],
    });
    expect(pedido.request.headers.get('If-Match')).toBe('"revisao-1"');

    await tela.atender(pedido, reciboDoReenvio(['item-1'], 2));
    expect(campo(tela, 'Data de nascimento').value).toBe('1971-03-04');
    expect(alertas()).toEqual([]);
    expect(tela.pagina.confirmarSaida()).toBe(true);
    const reenviado = NA_SITUACAO(NASCIMENTO, Codigo.REENVIADO);
    await tela.relerTudo([umPedido({ itens: [reenviado] })], comDadosNaRevisao(2));
    expect(tela.tela.querySelector('ptl-dado-pedido')).toBeNull();
    expect(tela.botoesDeReenviar()).toEqual([]);
  });

  it('distingue o mesmo dado de duas pessoas da família e reenvia só o que mudou', async () => {
    await abrir([RENDA_DE_MARIA, RENDA_DE_JOAO]);
    expect([campo(tela, DA_MARIA).value, campo(tela, DO_JOAO).value]).toEqual(['1000', '2000']);

    await responder(tela, DO_JOAO, '2500');

    expect(tela.texto('.pedido__reenvio')).toContain(
      `Sem resposta nova, continuam abertos: ${DA_MARIA}.`,
    );
    await tela.clicar(tela.reenviar());
    const pedido = tela.pedidoDeReenvio();
    expect(pedido.request.body).toEqual({
      itens: [{ itemDoPedidoId: 'renda-membro-2', resposta: 2500 }],
    });
    await tela.atender(pedido, reciboDoReenvio(['renda-membro-2'], 2));
    await tela.relerTudo(
      [umPedido({ itens: [RENDA_DE_MARIA, NA_SITUACAO(RENDA_DE_JOAO, Codigo.REENVIADO)] })],
      comDadosNaRevisao(2),
    );
  });

  it('junta documento e dado prontos em um só reenvio', async () => {
    const aberto = comDadosNaRevisao(1, { documentos: documentosDaFase(COM_ARQUIVO) });
    await abrir([umItem(), RENDA_DE_MARIA, RENDA_DE_JOAO], aberto);
    expect(tela.botoesDeReenviar()).toHaveLength(1);

    await responder(tela, DA_MARIA, '1500');
    await tela.clicar(tela.reenviar());

    const pedido = tela.pedidoDeReenvio();
    expect(pedido.request.body).toEqual({
      itens: [{ itemDoPedidoId: 'item-1' }, { itemDoPedidoId: 'renda-membro-1', resposta: 1500 }],
    });
    await tela.atender(pedido, reciboDoReenvio(['item-1', 'renda-membro-1'], 2));
    const reenviados = [umItem(), RENDA_DE_MARIA].map((i) => NA_SITUACAO(i, Codigo.REENVIADO));
    await tela.relerTudo([umPedido({ itens: reenviados })], comDadosNaRevisao(2));
  });

  it('a resposta igual à gravada não se reenvia', async () => {
    await abrir([RENDA_DE_MARIA]);

    await responder(tela, DA_MARIA, '1500');
    await responder(tela, DA_MARIA, '1000');

    expect(tela.motivo()).not.toBe('');
    expect(alertas()).toEqual([]);
    expect(tela.pagina.confirmarSaida()).toBe(true);
  });

  it('a resposta obrigatória apagada não se reenvia: mostra o que falta no campo', async () => {
    await abrir([RENDA_DE_MARIA]);
    await responder(tela, DA_MARIA, '');

    await tela.clicar(tela.reenviar());

    tela.semPedidoDeReenvio();
    expect(document.activeElement).toBe(campo(tela, DA_MARIA));
    expect(campo(tela, DA_MARIA).getAttribute('aria-invalid')).toBe('true');
  });

  it('a resposta não obrigatória apagada vai como nula, para retirar a gravada', async () => {
    const opcional = comDadosNaRevisao(1, { formulario: comDadoOpcional('EMAIL_DE_CONTATO') });
    await abrir([CONTATO], opcional);
    await responder(tela, 'E-mail', '');

    await tela.clicar(tela.reenviar());

    const pedido = tela.pedidoDeReenvio();
    expect(pedido.request.body).toEqual({ itens: [{ itemDoPedidoId: 'item-1', resposta: null }] });
    await tela.atender(pedido, reciboDoReenvio(['item-1'], 2));
    const reenviado = NA_SITUACAO(CONTATO, Codigo.REENVIADO);
    await tela.relerTudo([umPedido({ itens: [reenviado] })], comDadosNaRevisao(2));
  });

  it('o endereço em que ninguém mexeu não conta como resposta nova; o número mudado, sim', async () => {
    await abrir([umDado({ nome: 'Endereço', dado: { codigo: 'ENDERECO_RESIDENCIAL' } })]);
    await tela.assentar(1000);
    expect(tela.motivo()).toBe('Para reenviar, mude a resposta de pelo menos um item.');
    expect(tela.pagina.confirmarSaida()).toBe(true);

    await responder(tela, 'Número', '800');
    await tela.clicar(tela.reenviar());

    const pedido = tela.pedidoDeReenvio();
    expect(pedido.request.body).toMatchObject({
      itens: [
        {
          itemDoPedidoId: 'item-1',
          resposta: { cep: '79096730', numero: '800', bairro: 'Caiobá' },
        },
      ],
    });
    await tela.cairARede(pedido);
    await tela.receberPedidos(umPedido());
  });

  it.each([
    {
      caso: 'o número que não se reconhece',
      pedido: RENDA_DE_MARIA,
      rotulo: DA_MARIA,
      digitado: 'mil e pouco',
    },
    {
      caso: 'o CEP por resolver',
      pedido: umDado({ nome: 'Endereço', dado: { codigo: 'ENDERECO_RESIDENCIAL' } }),
      rotulo: 'CEP',
      digitado: '685',
    },
  ])('$caso não vai como resposta apagada', async ({ pedido, rotulo, digitado }) => {
    const formulario = comDadoOpcional(pedido.dado?.codigo ?? '');
    await abrir([pedido], comDadosNaRevisao(1, { formulario }));
    await tela.assentar(1000);
    await responder(tela, rotulo, digitado);
    await tela.assentar(1000);

    await tela.clicar(tela.botoesDeReenviar()[0]);

    tela.semPedidoDeReenvio();
  });

  it('o campo sem resposta gravada, preenchido pela metade, segura o reenvio dos outros', async () => {
    const semARendaDeJoao = [
      { id: 'membro-1', respostas: { RENDA: 1000 } },
      { id: 'membro-2', respostas: {} },
    ];
    const formulario = comDadoOpcional('RENDA');
    const aberto = comDadosNaRevisao(1, { formulario, grupos: { FAMILIA: semARendaDeJoao } });
    await abrir([RENDA_DE_MARIA, RENDA_DE_JOAO], aberto);
    await responder(tela, DA_MARIA, '1500');
    await responder(tela, DO_JOAO, 'mil e pouco');

    await tela.clicar(tela.reenviar());

    tela.semPedidoDeReenvio();
    expect(document.activeElement).toBe(campo(tela, DO_JOAO));
    expect(campo(tela, DO_JOAO).getAttribute('aria-invalid')).toBe('true');
    await responder(tela, DO_JOAO, '');
    await tela.clicar(tela.reenviar());
    const pedido = tela.pedidoDeReenvio();
    expect(pedido.request.body).toEqual({
      itens: [{ itemDoPedidoId: 'renda-membro-1', resposta: 1500 }],
    });
    await tela.atender(pedido, reciboDoReenvio(['renda-membro-1'], 2));
    const reenviados = [NA_SITUACAO(RENDA_DE_MARIA, Codigo.REENVIADO), RENDA_DE_JOAO];
    await tela.relerTudo([umPedido({ itens: reenviados })], comDadosNaRevisao(2));
  });

  it('com pendência não reenvia: mostra o que falta e leva o foco ao campo', async () => {
    await abrir([CONTATO]);
    await responder(tela, 'E-mail', 'outra@exemplo.br');

    await tela.clicar(tela.reenviar());

    tela.semPedidoDeReenvio();
    const confirmacao = campo(tela, 'Confirme E-mail');
    expect(document.activeElement).toBe(confirmacao);
    expect(descricoesDe(confirmacao)).toHaveLength(2);
    expect(descricoesDe(confirmacao)[0]).toBe(EXPLICACAO_DO_DADO);

    await responder(tela, 'Confirme E-mail', 'outra@exemplo.br');
    await tela.clicar(tela.reenviar());
    const pedido = tela.pedidoDeReenvio();
    expect(pedido.request.body).toEqual({
      itens: [{ itemDoPedidoId: 'item-1', resposta: 'outra@exemplo.br' }],
    });
    await tela.atender(pedido, reciboDoReenvio(['item-1'], 2));
    const reenviado = NA_SITUACAO(CONTATO, Codigo.REENVIADO);
    await tela.relerTudo([umPedido({ itens: [reenviado] })], comDadosNaRevisao(2));
  });

  it('o dado já mudado pelo formulário só abre o campo a pedido, com o foco nele', async () => {
    const mudados = [RENDA_DE_MARIA, RENDA_DE_JOAO].map((item) =>
      NA_SITUACAO(item, Codigo.ALTERADO_NO_FORMULARIO),
    );
    await abrir(mudados);
    expect(tela.tela.querySelector('ptl-dado-pedido')).toBeNull();

    await tela.clicar(tela.botao(`Reenviar mesmo assim — ${DO_JOAO}`));

    expect(document.activeElement).toBe(campo(tela, DO_JOAO));
    expect(tela.botao(`Reenviar mesmo assim — ${DA_MARIA}`)).toBeDefined();
  });

  it('o nome que vem da conta e mudou desde o envio não vai no reenvio de outro item', async () => {
    const nome = umDado({ itemDoPedidoId: 'nome', nome: 'Nome', dado: { codigo: 'NOME' } });
    await abrir([nome, RENDA_DE_MARIA], comNomeDesatualizado());
    expect(tela.motivo()).toBe('Para reenviar, mude a resposta de pelo menos um item.');
    expect(alertas()).toEqual([]);
    expect(tela.pagina.confirmarSaida()).toBe(true);

    await responder(tela, DA_MARIA, '1500');
    await tela.clicar(tela.reenviar());

    const pedido = tela.pedidoDeReenvio();
    expect(pedido.request.body).toEqual({
      itens: [{ itemDoPedidoId: 'renda-membro-1', resposta: 1500 }],
    });
    await tela.cairARede(pedido);
    await tela.receberPedidos(umPedido({ itens: [nome, RENDA_DE_MARIA] }));
  });

  it('o campo que a releitura escondeu ainda pede confirmação para sair', async () => {
    const endereco = umDado({ nome: 'Endereço', dado: { codigo: 'ENDERECO_RESIDENCIAL' } });
    await abrir([endereco]);
    await tela.assentar(1000);
    await responder(tela, 'Número', '800');
    await tela.clicar(tela.reenviar());
    await tela.atender(
      tela.pedidoDeReenvio(),
      ...recusaDaApi(412, 'Conflito', { code: 'uniplus.selecao.inscricao.precondicao_falhou' }),
    );
    const escondido = comEnderecoSoNaModalidade('AC');
    await tela.relerTudo(
      [umPedido({ itens: [endereco] })],
      comDadosNaRevisao(2, { formulario: escondido, grupos: {} }),
    );
    expect(tela.tela.querySelector('ptl-dado-pedido')).toBeNull();

    const saida = tela.pagina.confirmarSaida();
    await tela.assentar();

    expect(tela.texto('ptl-confirmacao-de-saida')).toContain('Há resposta que você mudou');
    await tela.clicar(tela.botao('Continuar nesta página'));
    expect(await saida).toBe(false);
  });

  it('o dado que o formulário não mostra tem orientação, sem campo nem reenvio', async () => {
    const endereco = umDado({ nome: 'Endereço', dado: { codigo: 'ENDERECO_RESIDENCIAL' } });
    const formulario = comEnderecoSoNaModalidade('AC');

    await abrir([endereco], comDadosNaRevisao(1, { formulario, grupos: {} }));

    expect(tela.texto('ptl-item-pedido')).toContain(
      'Com as respostas atuais, este item não aparece no seu formulário.',
    );
    expect(tela.tela.querySelector('ptl-dado-pedido')).toBeNull();
    expect(tela.botoesDeReenviar()).toEqual([]);
  });

  it('o prazo que encerra com resposta digitada diz junto do item que ela não foi reenviada', async () => {
    await abrir([RENDA_DE_MARIA, RENDA_DE_JOAO]);
    await responder(tela, DA_MARIA, '1500');
    const encerrados = [RENDA_DE_MARIA, RENDA_DE_JOAO].map((item) =>
      NA_SITUACAO(item, Codigo.PRAZO_ENCERRADO),
    );

    await tela.clicar(tela.botao('Atualizar os prazos'));
    await tela.receberPedidos(umPedido({ itens: encerrados }));

    const [maria, joao] = tela.textos('ptl-item-pedido');
    expect(maria).toContain('A nova resposta não foi reenviada');
    expect(maria).toContain('Ela não vale. Vale o que você enviou antes.');
    expect(joao).not.toContain('A nova resposta não foi reenviada');
    expect(tela.tela.querySelector('ptl-dado-pedido')).toBeNull();
    expect(tela.pagina.confirmarSaida()).toBe(true);
  });

  it('sair com resposta digitada e não reenviada pede confirmação', async () => {
    await abrir([RENDA_DE_MARIA]);
    expect(tela.pagina.confirmarSaida()).toBe(true);

    await responder(tela, DA_MARIA, '1500');
    const saida = tela.pagina.confirmarSaida();
    await tela.assentar();

    expect(tela.texto('ptl-confirmacao-de-saida')).toContain(
      'Há resposta que você mudou e ainda não reenviou. Se sair agora, você perde a mudança.',
    );
    await tela.clicar(tela.botao('Continuar nesta página'));
    expect(await saida).toBe(false);
    expect(campo(tela, DA_MARIA).value).toBe('1500');
  });

  it('não apresenta violação de acessibilidade com o campo, a resposta nova e a pendência', async () => {
    await abrir([CONTATO, RENDA_DE_MARIA, RENDA_DE_JOAO]);
    expect(await tela.violacoes()).toEqual([]);

    await responder(tela, 'E-mail', 'outra@exemplo.br');
    await tela.clicar(tela.reenviar());

    expect(await tela.violacoes()).toEqual([]);
  });
});
