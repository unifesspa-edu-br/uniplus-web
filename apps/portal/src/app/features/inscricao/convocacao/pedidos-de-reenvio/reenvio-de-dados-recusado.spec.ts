import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SituacaoDoItemDoPedidoCodigo as Codigo } from '@uniplus/shared-data/selecao';

import { recusaDaApi } from '../convocacao.testing';
import { PaginaDeReenvio, reciboDoReenvio, textoDe } from './pagina-de-reenvio.testing';
import { umPedido } from './pedidos-de-reenvio.testing';
import {
  EXPLICACAO_DO_DADO,
  NASCIMENTO,
  RENDA_DE_JOAO,
  RENDA_DE_MARIA,
  campo,
  comDadosNaRevisao,
  descricoesDe,
  responder,
} from './reenvio-de-dados.testing';

const DA_MARIA = 'Renda, Maria Marli';
const DO_JOAO = 'Renda, João Bento';
const RECUSADA = { code: 'uniplus.selecao.teste.valor_recusado', message: 'Valor recusado.' };

describe('Reenvio de dados que não foi aceito', () => {
  const itens = [NASCIMENTO, RENDA_DE_MARIA, RENDA_DE_JOAO];
  const pedidos = [umPedido({ itens })];
  const enviado = {
    itens: [
      { itemDoPedidoId: 'item-1', resposta: '1971-03-04' },
      { itemDoPedidoId: 'renda-membro-1', resposta: 1500 },
      { itemDoPedidoId: 'renda-membro-2', resposta: 2500 },
    ],
  };
  let tela: PaginaDeReenvio;

  beforeEach(async () => {
    tela = await PaginaDeReenvio.abrir(pedidos, comDadosNaRevisao(1));
    await responder(tela, 'Data de nascimento', '1971-03-04');
    await responder(tela, DA_MARIA, '1500');
    await responder(tela, DO_JOAO, '2500');
    await tela.clicar(tela.reenviar());
  });

  afterEach(() => tela.encerrar());

  const recusar = (...errors: object[]): Promise<void> =>
    tela.atender(
      tela.pedidoDeReenvio(),
      ...recusaDaApi(422, 'O reenvio tem recusas', {
        code: 'uniplus.selecao.validacao',
        errors,
      }),
    );
  const comRecusa = (): number[] =>
    [...tela.tela.querySelectorAll('ptl-item-pedido')].flatMap((item, posicao) =>
      textoDe(item.querySelector('ui-recusa-do-campo')).includes(RECUSADA.message) ? [posicao] : [],
    );
  const digitados = (): string[] =>
    ['Data de nascimento', DA_MARIA, DO_JOAO].map((rotulo) => campo(tela, rotulo).value);

  it.each([
    ['DATA_NASCIMENTO', 0],
    ['FAMILIA.membro-1.RENDA', 1],
    ['FAMILIA.membro-2.RENDA', 2],
    ['itens.item-1.resposta', 0],
    ['itens.renda-membro-2.resposta', 2],
    ['itens.renda-membro-1', 1],
  ])(
    'a recusa de %s fica só junto do item dela, com o foco no título dele',
    async (field, qual) => {
      await recusar({ field, ...RECUSADA });

      expect(comRecusa()).toEqual([qual]);
      expect(document.activeElement).toBe(tela.tela.querySelectorAll('h4')[qual]);
      await tela.relerTudo(pedidos, comDadosNaRevisao(1));
      const [primeiro] = [campo(tela, ['Data de nascimento', DA_MARIA, DO_JOAO][qual])];
      expect(descricoesDe(primeiro).slice(0, 2)).toEqual([
        EXPLICACAO_DO_DADO,
        expect.stringContaining(RECUSADA.message),
      ]);
      expect(digitados()).toEqual(['1971-03-04', '1500', '2500']);
    },
  );

  it('a recusa de um dado que ninguém pediu fica no pedido, sem se perder', async () => {
    await recusar({ field: 'FAMILIA.membro-9.RENDA', ...RECUSADA });

    expect(comRecusa()).toEqual([]);
    expect(tela.texto('ptl-resultado-do-reenvio')).toContain(RECUSADA.message);
    await tela.relerTudo(pedidos, comDadosNaRevisao(1));
  });

  it('mudar a resposta recusada tira só a recusa dela, sem tirar o foco do campo', async () => {
    await recusar(
      { field: 'FAMILIA.membro-1.RENDA', ...RECUSADA },
      { field: 'FAMILIA.membro-2.RENDA', ...RECUSADA },
    );
    await tela.relerTudo(pedidos, comDadosNaRevisao(1));
    expect(comRecusa()).toEqual([1, 2]);

    campo(tela, DA_MARIA).focus();
    await responder(tela, DA_MARIA, '1600');

    expect(comRecusa()).toEqual([2]);
    expect(document.activeElement).toBe(campo(tela, DA_MARIA));
  });

  it.each([
    [412, 'uniplus.selecao.inscricao.precondicao_falhou'],
    [409, 'uniplus.selecao.inscricao.conflito_de_concorrencia'],
  ])('com %i relê, conserva o digitado e só reenvia quando a pessoa pede', async (status, code) => {
    await tela.atender(tela.pedidoDeReenvio(), ...recusaDaApi(status, 'Conflito', { code }));
    await tela.relerTudo(pedidos, comDadosNaRevisao(2, { rendaDeMaria: 1100 }));

    expect(digitados()).toEqual(['1971-03-04', '1500', '2500']);
    tela.semPedidoDeReenvio();

    await tela.clicar(tela.reenviar());
    const outro = tela.pedidoDeReenvio();
    expect(outro.request.headers.get('If-Match')).toBe('"revisao-2"');
    expect(outro.request.body).toEqual(enviado);
    await tela.cairARede(outro);
    await tela.receberPedidos(...pedidos);
  });

  it('sem resposta, conserva o digitado, espera sem deixar mudar e repete o mesmo corpo', async () => {
    const primeiro = tela.pedidoDeReenvio();
    await tela.cairARede(primeiro);
    await tela.receberPedidos(...pedidos);

    expect(digitados()).toEqual(['1971-03-04', '1500', '2500']);
    expect(tela.tela.querySelectorAll('ptl-dado-pedido fieldset:disabled')).toHaveLength(3);
    await tela.clicar(tela.reenviar());

    const segundo = tela.pedidoDeReenvio();
    expect(segundo.request.body).toEqual(enviado);
    expect(segundo.request.headers.get('Idempotency-Key')).toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
    await tela.atender(segundo, reciboDoReenvio(['item-1'], 2));
    await tela.relerTudo([umPedido({ itens: [] })], comDadosNaRevisao(2));
  });

  it('sem resposta e com o prazo já terminado, diz junto de cada item que ela não foi reenviada', async () => {
    await tela.cairARede(tela.pedidoDeReenvio());
    const encerrados = itens.map((item) => ({
      ...item,
      situacao: { codigo: Codigo.PRAZO_ENCERRADO, rotulo: 'Encerrado' },
    }));

    await tela.relerTudo([umPedido({ itens: encerrados })], comDadosNaRevisao(1));

    expect(tela.textos('ptl-item-pedido ui-alert')).toHaveLength(3);
    expect(tela.texto('ptl-item-pedido ui-alert')).toContain('A nova resposta não foi reenviada');
  });

  it('nem a resposta nem o texto do pedido saem da página', async () => {
    await tela.atender(tela.pedidoDeReenvio(), null);
    await tela.receberPedidos(...pedidos);

    const fora = [
      tela.anuncio,
      document.title,
      location.href,
      JSON.stringify([{ ...localStorage }, { ...sessionStorage }]),
      String(tela.erros.handleError.mock.calls),
    ].join(' ');

    expect(tela.erros.handleError).toHaveBeenCalledOnce();
    for (const sensivel of ['1971-03-04', '1500', '2500', EXPLICACAO_DO_DADO]) {
      expect(fora).not.toContain(sensivel);
    }
  });
});
