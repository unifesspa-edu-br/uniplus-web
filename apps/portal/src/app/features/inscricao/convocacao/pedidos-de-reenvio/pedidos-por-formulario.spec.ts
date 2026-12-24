import { describe, expect, it } from 'vitest';
import {
  type PedidoDeReenvioDto,
  SituacaoDoItemDoPedidoCodigo as Codigo,
} from '@uniplus/shared-data/selecao';

import { ABERTO, PEDIDO } from '../convocacao.testing';
import { avisoDoQueMudou, pedidosPorFormulario } from './pedidos-por-formulario';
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
const PRORROGADO = '2027-02-06T02:59:00Z';

const agrupar = (...pedidos: PedidoDeReenvioDto[]) =>
  pedidosPorFormulario(CONVOCACAO_DOS_PEDIDOS, pedidos, []);

const EM_ANALISE = 'O seu cadastro está em análise.';
const agruparImpedido = (...pedidos: PedidoDeReenvioDto[]) =>
  pedidosPorFormulario(CONVOCACAO_DOS_PEDIDOS, pedidos, [
    { ...ABERTO, impedimentosDoEnvio: [{ codigo: 'uniplus.selecao.um', mensagem: EM_ANALISE }] },
  ]);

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
      itens: [
        {
          pessoa: 'Maria Marli',
          justificativa: { motivo: 'Documento ilegível', explicacao: umItem().explicacao },
        },
      ],
    });
  });

  const linkDoItem = (formularios: ReturnType<typeof agrupar>) =>
    formularios[0].pedidos[0].itens[0].link;

  it.each([Codigo.ABERTO, Codigo.ALTERADO_NO_FORMULARIO])(
    'o documento que ainda se corrige (%s) leva ao formulário, pelo identificador do item',
    (codigo) => {
      expect(linkDoItem(agrupar(umPedido({ itens: [itemEm(codigo)] })))).toEqual({
        rota: [...ROTA_DOS_FORMULARIOS, 'HABILITACAO'],
        consulta: { item: 'item-1' },
      });
    },
  );

  it.each([Codigo.PRAZO_ENCERRADO, Codigo.SUBSTITUIDO_POR_NOVO_PEDIDO])(
    'o documento que já não se corrige (%s) não tem link próprio',
    (codigo) => {
      expect(linkDoItem(agrupar(umPedido({ itens: [itemEm(codigo)] })))).toBeNull();
    },
  );

  it('o dado do formulário não tem link próprio', () => {
    const itens = [umItem({ documento: undefined, dado: { codigo: 'ESCOLA' } })];

    expect(linkDoItem(agrupar(umPedido({ itens })))).toBeNull();
  });

  it('com o envio impedido, nenhum item tem link próprio', () => {
    expect(linkDoItem(agruparImpedido(umPedido()))).toBeNull();
  });

  it('o item sem motivo nem texto fica sem os dois', () => {
    const itens = [umItem({ motivo: undefined, explicacao: undefined })];

    const [pedido] = agrupar(umPedido({ itens }))[0].pedidos;

    expect(pedido.itens[0].justificativa).toEqual({ motivo: null, explicacao: null });
  });

  it('numera os formulários sem título, para não se confundirem', () => {
    const semTitulo = umPedido({ formularioTitulo: undefined });
    const outro = { ...semTitulo, pedidoId: 'pedido-2', formularioCodigo: 'OUTRO' };

    const semTituloNaConvocacao = { ...ABERTO, titulo: null };
    const resumos = [semTituloNaConvocacao, { ...semTituloNaConvocacao, codigo: 'OUTRO' }];
    const formularios = pedidosPorFormulario(CONVOCACAO_DOS_PEDIDOS, [semTitulo, outro], resumos);

    expect(formularios.map((f) => f.titulo)).toEqual([
      'Formulário da convocação 1',
      'Formulário da convocação 2',
    ]);
  });

  it('numera o título repetido pela ordem da convocação, mesmo com pedido num só formulário', () => {
    const resumos = [{ ...ABERTO, codigo: 'OUTRO' }, ABERTO];

    const [formulario] = pedidosPorFormulario(CONVOCACAO_DOS_PEDIDOS, [umPedido()], resumos);

    expect(formulario.titulo).toBe('Habilitação 2');
  });

  it('distingue os formulários de mesmo título que já não estão na convocação', () => {
    const outro = umPedido({ pedidoId: 'pedido-2', formularioCodigo: 'ANTIGO' });
    const terceiro = umPedido({ pedidoId: 'pedido-3', formularioCodigo: 'MAIS_ANTIGO' });
    const resumos = [{ ...ABERTO, codigo: 'ATUAL' }];

    const formularios = pedidosPorFormulario(CONVOCACAO_DOS_PEDIDOS, [outro, terceiro], resumos);

    expect(formularios.map((f) => f.titulo)).toEqual(['Habilitação 2', 'Habilitação 3']);
  });

  it.each([Codigo.ABERTO, Codigo.ALTERADO_NO_FORMULARIO])(
    'com um item %s, leva ao formulário daquela convocação',
    (codigo) => {
      const itens = [itemEm(Codigo.PRAZO_ENCERRADO), itemEm(codigo, { itemDoPedidoId: 'item-2' })];

      expect(agrupar(umPedido({ itens }))[0].link).toEqual({
        nome: 'Abrir o formulário: Habilitação',
        rota: [...ROTA_DOS_FORMULARIOS, 'HABILITACAO'],
      });
    },
  );

  it('com o envio restrito, o item já reenviado não manda enviar nem leva ao formulário', () => {
    const liberado = umItem({ documento: { exigenciaId: 'outro-documento' } });
    const restrito = { ...ABERTO, itensLiberados: [liberado] };
    const itens = [itemEm(Codigo.ALTERADO_NO_FORMULARIO)];

    const [formulario] = pedidosPorFormulario(
      CONVOCACAO_DOS_PEDIDOS,
      [umPedido({ itens })],
      [restrito],
    );

    expect(formulario.link).toBeNull();
    expect(formulario.pedidos[0].itens[0]).toMatchObject({
      link: null,
      situacao: 'Você já mudou este item e enviou o formulário depois do pedido.',
    });
  });

  it.each([Codigo.PRAZO_ENCERRADO, Codigo.SUBSTITUIDO_POR_NOVO_PEDIDO, 'SITUACAO_NOVA' as Codigo])(
    'só com item %s, não leva ao formulário',
    (codigo) => {
      expect(agrupar(umPedido({ itens: [itemEm(codigo)] }))[0].link).toBeNull();
    },
  );

  it('o pedido sem fim de prazo não traz data', () => {
    const [pedido] = agrupar(umPedido({ fimDoPrazo: undefined }))[0].pedidos;

    expect(pedido.fimDoPrazo).toBeNull();
  });
});

describe('o formulário com o envio impedido', () => {
  it('leva o impedimento, não manda enviar e continua com o link', () => {
    const [formulario] = agruparImpedido(umPedido());

    expect(formulario.impedimento).toBe(EM_ANALISE);
    expect(formulario.pedidos[0].itens[0].situacao).toBe('Este item ainda precisa de correção.');
    expect(formulario.link).not.toBeNull();
  });

  it('o impedimento que surge é anunciado com a mensagem, e o que acaba, com o formulário', () => {
    expect(avisoDoQueMudou(agrupar(umPedido()), agruparImpedido(umPedido()))).toBe(EM_ANALISE);
    expect(avisoDoQueMudou(agruparImpedido(umPedido()), agrupar(umPedido()))).toBe(
      'Você já pode enviar Habilitação de novo.',
    );
  });
});

describe('o formulário com o envio recusado sem motivo', () => {
  const [recusado] = pedidosPorFormulario(
    CONVOCACAO_DOS_PEDIDOS,
    [umPedido()],
    [{ ...ABERTO, aceitaEnvio: false }],
  );

  it('não manda corrigir nem enviar, e o documento não tem link próprio', () => {
    expect(recusado.impedimento).toBe('Agora não é possível enviar este formulário.');
    expect(recusado.pedidos[0].itens[0]).toMatchObject({
      situacao: 'Este item ainda precisa de correção.',
      link: null,
    });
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
