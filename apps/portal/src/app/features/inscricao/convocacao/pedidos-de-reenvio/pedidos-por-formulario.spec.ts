import { describe, expect, it } from 'vitest';
import {
  type PedidoDeReenvioDto,
  SituacaoDoItemDoPedidoCodigo as Codigo,
} from '@uniplus/shared-data/selecao';

import { PEDIDO } from '../convocacao.testing';
import { aindaSeReenvia, avisoDoQueMudou, pedidosPorFormulario } from './pedidos-por-formulario';
import {
  CONVOCACAO_DOS_PEDIDOS,
  FIM_POR_EXTENSO,
  itemEm,
  umItem,
  umPedido,
} from './pedidos-de-reenvio.testing';

const { processoSeletivoId, convocacaoId } = PEDIDO;
const ROTA_DOS_FORMULARIOS = [
  '/inscricao',
  processoSeletivoId,
  'convocacoes',
  convocacaoId,
  'formularios',
];
const MARIA = { ocorrenciaId: 'membro-1', rotulo: 'Maria Marli' };
const DADO = { documento: undefined, dado: { codigo: 'RENDA' } };
const DADO_DE_MARIA = {
  documento: undefined,
  dado: { codigo: 'RENDA', grupoCodigo: 'FAMILIA' },
  pessoa: MARIA,
};
const PRORROGADO = '2027-02-06T02:59:00Z';

const agrupar = (...pedidos: PedidoDeReenvioDto[]) =>
  pedidosPorFormulario(CONVOCACAO_DOS_PEDIDOS, pedidos);

const socioeconomico = umPedido({
  pedidoId: 'pedido-2',
  formularioCodigo: 'SOCIOECONOMICO',
  formularioTitulo: 'Dados socioeconômicos',
});

describe('pedidosPorFormulario', () => {
  it('junta os pedidos do mesmo formulário, na ordem em que chegam', () => {
    const outroDaHabilitacao = umPedido({ pedidoId: 'pedido-3' });

    const formularios = agrupar(umPedido(), socioeconomico, outroDaHabilitacao);

    expect(formularios.map((f) => [f.titulo, f.pedidos.map((p) => p.pedidoId)])).toEqual([
      ['Habilitação', ['pedido-1', 'pedido-3']],
      ['Dados socioeconômicos', ['pedido-2']],
    ]);
  });

  it('escreve as datas no horário de Belém e leva a pessoa e o texto do item', () => {
    const pessoa = { ocorrenciaId: 'membro-1', rotulo: 'Maria Marli' };

    const [pedido] = agrupar(umPedido({ itens: [umItem({ pessoa })] }))[0].pedidos;

    expect(pedido).toMatchObject({
      pedidoEm: '03/02/2027, 09:00, horário de Belém',
      fimDoPrazo: FIM_POR_EXTENSO,
      itens: [{ pessoa: 'Maria Marli', explicacao: umItem().explicacao, comprovante: null }],
    });
  });

  it('numera os formulários sem título, para não se confundirem', () => {
    const semTitulo = umPedido({ formularioTitulo: undefined });
    const outro = { ...semTitulo, pedidoId: 'pedido-2', formularioCodigo: 'OUTRO' };

    expect(agrupar(semTitulo, outro).map((f) => f.titulo)).toEqual([
      'Formulário da convocação 1',
      'Formulário da convocação 2',
    ]);
  });

  it.each([Codigo.ABERTO, Codigo.ALTERADO_NO_FORMULARIO])(
    'o documento %s se reenvia, com a pessoa a que se refere',
    (codigo) => {
      const itens = [itemEm(codigo), itemEm(codigo, { pessoa: MARIA })];

      const naTela = agrupar(umPedido({ itens }))[0].pedidos[0].itens;

      expect(naTela.map((item) => item.documentoAReenviar)).toEqual([
        { exigenciaId: 'exigencia-1', ocorrenciaId: null },
        { exigenciaId: 'exigencia-1', ocorrenciaId: 'membro-1' },
      ]);
      expect(naTela.map((item) => item.dadoAReenviar)).toEqual([null, null]);
    },
  );

  it.each([Codigo.ABERTO, Codigo.ALTERADO_NO_FORMULARIO])(
    'o dado %s se reenvia, com a pessoa a que se refere',
    (codigo) => {
      const itens = [itemEm(codigo, DADO), itemEm(codigo, DADO_DE_MARIA)];

      const naTela = agrupar(umPedido({ itens }))[0].pedidos[0].itens;

      expect(naTela.map((item) => item.dadoAReenviar)).toEqual([
        { dado: 'RENDA' },
        { dado: 'RENDA', ocorrencia: { grupo: 'FAMILIA', id: 'membro-1' } },
      ]);
      expect(naTela.map((item) => item.documentoAReenviar)).toEqual([null, null]);
    },
  );

  it.each([
    Codigo.EM_VERIFICACAO,
    Codigo.REENVIADO,
    Codigo.PRAZO_ENCERRADO,
    Codigo.SUBSTITUIDO_POR_NOVO_PEDIDO,
    'SITUACAO_NOVA' as Codigo,
  ])('o item %s não se reenvia', (codigo) => {
    const itens = [itemEm(codigo), itemEm(codigo, DADO)];

    const naTela = agrupar(umPedido({ itens }))[0].pedidos[0].itens;

    expect(naTela.map(aindaSeReenvia)).toEqual([false, false]);
  });

  it.each([Codigo.PRAZO_ENCERRADO, Codigo.SUBSTITUIDO_POR_NOVO_PEDIDO])(
    'o dado %s guarda de qual resposta era, para dizer que ela não foi reenviada',
    (codigo) => {
      const [item] = agrupar(umPedido({ itens: [itemEm(codigo, DADO)] }))[0].pedidos[0].itens;

      expect(item.dadoSemReenvio).toEqual({ dado: 'RENDA' });
    },
  );

  it('o item reenviado com número leva ao comprovante, com nome que o distingue', () => {
    const pessoa = { ocorrenciaId: 'membro-1', rotulo: 'Maria Marli' };
    const reenviado = itemEm(Codigo.REENVIADO, { numeroDoComprovante: 2, pessoa });

    const [item] = agrupar(umPedido({ itens: [reenviado] }))[0].pedidos[0].itens;

    expect(item.comprovante).toEqual({
      nome: 'Ver comprovante 2: Comprovante de residência, Maria Marli',
      rota: [...ROTA_DOS_FORMULARIOS, 'HABILITACAO', 'comprovantes', '2'],
    });
  });

  it.each([
    ['reenviado sem número', itemEm(Codigo.REENVIADO)],
    ['em verificação com número', itemEm(Codigo.EM_VERIFICACAO, { numeroDoComprovante: 2 })],
  ])('o item %s não leva a comprovante', (_, item) => {
    expect(agrupar(umPedido({ itens: [item] }))[0].pedidos[0].itens[0].comprovante).toBeNull();
  });
});

describe('avisoDoQueMudou', () => {
  const antes = agrupar(umPedido(), socioeconomico);
  const encerrado = `O prazo terminou em ${FIM_POR_EXTENSO}. Vale o que você enviou antes.`;

  it('diz o formulário e o novo fim só do pedido que mudou', () => {
    const depois = agrupar(umPedido({ fimDoPrazo: PRORROGADO }), socioeconomico);

    expect(avisoDoQueMudou(antes, depois)).toBe(
      'O prazo de Habilitação agora termina em 05/02/2027, 23:59, horário de Belém.',
    );
  });

  it('não diz o mesmo prazo duas vezes quando dois pedidos do formulário mudam juntos', () => {
    const dois = [umPedido(), umPedido({ pedidoId: 'pedido-3' })];
    const prorrogados = dois.map((p) => ({ ...p, fimDoPrazo: PRORROGADO }));

    expect(avisoDoQueMudou(agrupar(...dois), agrupar(...prorrogados))).toBe(
      'O prazo de Habilitação agora termina em 05/02/2027, 23:59, horário de Belém.',
    );
  });

  it('diz o item e a situação nova quando ela muda sem mudar o prazo', () => {
    const depois = agrupar(umPedido({ itens: [itemEm(Codigo.PRAZO_ENCERRADO)] }), socioeconomico);

    expect(avisoDoQueMudou(antes, depois)).toBe(`Comprovante de residência: ${encerrado}`);
  });

  it('distingue o item pela pessoa e não repete a mesma frase', () => {
    const pessoa = { ocorrenciaId: 'membro-1', rotulo: 'Maria Marli' };
    const dois = (codigo: Codigo) =>
      agrupar(
        umPedido({ itens: [itemEm(codigo, { pessoa })] }),
        umPedido({
          pedidoId: 'pedido-3',
          itens: [itemEm(codigo, { pessoa, itemDoPedidoId: 'item-2' })],
        }),
      );

    expect(avisoDoQueMudou(dois(Codigo.ABERTO), dois(Codigo.PRAZO_ENCERRADO))).toBe(
      `Comprovante de residência, Maria Marli: ${encerrado}`,
    );
  });

  it.each([
    ['nada mudou', [umPedido(), socioeconomico]],
    [
      'só o texto do pedido mudou',
      [umPedido({ itens: [umItem({ explicacao: 'Envie o verso.' })] }), socioeconomico],
    ],
    [
      'chegou um pedido novo',
      [umPedido(), socioeconomico, umPedido({ pedidoId: 'pedido-3', fimDoPrazo: PRORROGADO })],
    ],
  ])('não anuncia quando %s', (_, pedidos) => {
    expect(avisoDoQueMudou(antes, agrupar(...pedidos))).toBe('');
  });
});
