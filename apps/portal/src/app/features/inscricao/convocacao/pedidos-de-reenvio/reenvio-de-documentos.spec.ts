import { afterEach, describe, expect, it } from 'vitest';
import {
  SituacaoDoArquivoDoCandidatoCodigo as Arquivo,
  SituacaoDoItemDoPedidoCodigo as Codigo,
} from '@uniplus/shared-data/selecao';

import { recusaDaApi } from '../convocacao.testing';
import {
  COM_ARQUIVO,
  PaginaDeReenvio,
  abertoNaRevisao,
  arquivoNovo,
  documentoDoItem,
  reciboDoReenvio,
  textoDe,
} from './pagina-de-reenvio.testing';
import {
  EXPLICACAO,
  FIM_POR_EXTENSO,
  itemEm,
  umItem,
  umPedido,
} from './pedidos-de-reenvio.testing';

const ANEXE = 'Para reenviar, anexe um arquivo novo em pelo menos um item.';
const DESTAQUE = `Arquivo anexado, mas ainda não reenviado Ele só vale se você reenviar este pedido até ${FIM_POR_EXTENSO}.`;
const RENDA = umItem({
  itemDoPedidoId: 'item-2',
  nome: 'Comprovante de renda',
  documento: { exigenciaId: 'exigencia-2' },
});
const DOCUMENTO_DA_RENDA = documentoDoItem({ exigenciaId: 'exigencia-2', nome: RENDA.nome });

describe('Reenvio de documentos pedidos', () => {
  let tela: PaginaDeReenvio;
  const abrir = async (...argumentos: Parameters<typeof PaginaDeReenvio.abrir>): Promise<void> => {
    tela = await PaginaDeReenvio.abrir(...argumentos);
  };

  afterEach(() => tela.encerrar());

  it('sem arquivo novo, o botão diz o que falta e não reenvia', async () => {
    await abrir([umPedido()]);

    expect(tela.motivo()).toBe(ANEXE);
    expect(tela.reenviar().getAttribute('aria-disabled')).toBe('true');
    expect(tela.reenviar().disabled).toBe(false);
    await tela.clicar(tela.reenviar());

    tela.semPedidoDeReenvio();
  });

  it('o texto do pedido descreve o envio do arquivo', async () => {
    await abrir([umPedido()]);

    const zona = tela.tela.querySelector('ui-file-upload button');
    const [id] = zona?.getAttribute('aria-describedby')?.split(' ') ?? [];

    expect(textoDe(document.getElementById(id))).toBe(EXPLICACAO);
  });

  it('anexa, avisa que ainda não vale e reenvia com a versão relida; o recibo traz o comprovante', async () => {
    await abrir([umPedido()]);

    await tela.anexar();
    expect(tela.motivo()).toBe('Aguarde a atualização do formulário para reenviar.');
    await tela.relerTudo([umPedido()], abertoNaRevisao(2, COM_ARQUIVO));

    expect(tela.texto('ptl-item-pedido ui-alert .alert__body')).toBe(DESTAQUE);
    expect(tela.texto('.uni-uploader__item')).toContain(
      'Novo: só vale depois que você enviar este item de novo.',
    );
    expect(tela.motivo()).toBe('');
    await tela.clicar(tela.reenviar());

    const pedido = tela.pedidoDeReenvio();
    expect(pedido.request.body).toEqual({ itens: [{ itemDoPedidoId: 'item-1' }] });
    expect(pedido.request.headers.get('If-Match')).toBe('"revisao-2"');
    await tela.atender(pedido, reciboDoReenvio(['item-1'], 3));

    expect(tela.texto('ptl-resultado-do-reenvio')).toContain('Itens recebidos');
    expect(tela.texto('ptl-resultado-do-reenvio a')).toBe('Ver comprovante 3');
    expect(tela.anuncio).toBe('Itens recebidos.');
    expect(document.activeElement).toBe(tela.tela.querySelector('h4'));

    const reenviado = itemEm(Codigo.REENVIADO, { numeroDoComprovante: 3 });
    await tela.relerTudo([umPedido({ itens: [reenviado] })], abertoNaRevisao(3));

    expect(tela.tela.querySelector('insc-envio-do-documento')).toBeNull();
    expect(tela.botoesDeReenviar()).toEqual([]);
    expect(document.activeElement).toBe(tela.tela.querySelector('h4'));
  });

  it.each([
    ['não vem', reciboDoReenvio(['item-1'])],
    ['vem nulo', { ...reciboDoReenvio(['item-1']), numeroDoComprovante: null }],
  ])(
    'com arquivo em verificação, o número do comprovante %s e não há atalho',
    async (_, recibo) => {
      const emVerificacao = documentoDoItem({ arquivos: [arquivoNovo(Arquivo.EM_VERIFICACAO)] });
      await abrir([umPedido()], abertoNaRevisao(1, emVerificacao));

      await tela.clicar(tela.reenviar());
      await tela.atender(tela.pedidoDeReenvio(), recibo);

      expect(tela.texto('ptl-resultado-do-reenvio')).toContain(
        'O comprovante sai quando a verificação dos arquivos terminar.',
      );
      expect(tela.tela.querySelector('ptl-resultado-do-reenvio a')).toBeNull();
      await tela.relerTudo([umPedido({ itens: [itemEm(Codigo.REENVIADO)] })], abertoNaRevisao(2));
    },
  );

  it.each([
    ['foi recusado na verificação', { ...arquivoNovo(Arquivo.RECUSADO), mensagem: 'Recusado.' }],
    ['só teve o anterior retirado', { ...arquivoNovo(), retiradoNaCorrecaoPendente: true }],
    ['já valia no último envio', { ...arquivoNovo(), daCorrecaoPendente: false }],
  ])('o documento cujo arquivo %s não está pronto', async (_, arquivo) => {
    await abrir([umPedido()], abertoNaRevisao(1, documentoDoItem({ arquivos: [arquivo] })));

    expect(tela.motivo()).toBe(ANEXE);
    expect(tela.tela.querySelector('ptl-item-pedido ui-alert')).toBeNull();
  });

  it('reenvia só os itens prontos e diz quais continuam abertos', async () => {
    const pedidos = [umPedido({ itens: [umItem(), RENDA] })];
    await abrir(pedidos, abertoNaRevisao(1, COM_ARQUIVO, DOCUMENTO_DA_RENDA));

    expect(tela.texto('.pedido__reenvio')).toContain(
      'Sem arquivo novo, continuam abertos: Comprovante de renda.',
    );
    await tela.clicar(tela.reenviar());

    const pedido = tela.pedidoDeReenvio();
    expect(pedido.request.body).toEqual({ itens: [{ itemDoPedidoId: 'item-1' }] });
    await tela.atender(pedido, reciboDoReenvio(['item-1'], 2));
    await tela.relerTudo(
      [umPedido({ itens: [itemEm(Codigo.REENVIADO), RENDA] })],
      abertoNaRevisao(2, documentoDoItem(), DOCUMENTO_DA_RENDA),
    );
    expect(tela.motivo()).toBe(ANEXE);
  });

  it('separa a mesma exigência de duas pessoas da família', async () => {
    const pessoa = (ocorrenciaId: string, rotulo: string) =>
      umItem({ itemDoPedidoId: `item-${ocorrenciaId}`, pessoa: { ocorrenciaId, rotulo } });
    const itens = [pessoa('membro-1', 'Maria Marli'), pessoa('membro-2', 'João Bento')];
    const documentos = [
      documentoDoItem({ grupoCodigo: 'FAMILIA', ocorrenciaId: 'membro-1' }),
      { ...COM_ARQUIVO, grupoCodigo: 'FAMILIA', ocorrenciaId: 'membro-2' },
    ];
    await abrir([umPedido({ itens })], abertoNaRevisao(1, ...documentos));

    expect(tela.textos('ui-file-upload label')).toEqual([
      'Enviar Comprovante de residência, Maria Marli',
      'Enviar Comprovante de residência, João Bento',
    ]);
    await tela.clicar(tela.reenviar());

    const pedido = tela.pedidoDeReenvio();
    expect(pedido.request.body).toEqual({ itens: [{ itemDoPedidoId: 'item-membro-2' }] });
    await tela.atender(
      pedido,
      ...recusaDaApi(422, 'Recusa', {
        errors: [
          {
            field: 'documentos.exigencia-1.membro-2',
            code: 'uniplus.selecao.teste.faltam_arquivos',
            message: 'Faltam arquivos.',
          },
        ],
      }),
    );
    expect(
      tela.textos('ptl-item-pedido ui-recusa-do-campo .field__error > span:first-child'),
    ).toEqual(['Faltam arquivos.']);
    expect(document.activeElement).toBe(tela.tela.querySelectorAll('h4')[1]);
    await tela.relerTudo([umPedido({ itens })], abertoNaRevisao(1, ...documentos));
  });

  it('o item já mudado pelo formulário só abre o envio a pedido, com o foco nele', async () => {
    await abrir([umPedido({ itens: [itemEm(Codigo.ALTERADO_NO_FORMULARIO)] })]);
    expect(tela.tela.querySelector('insc-envio-do-documento')).toBeNull();

    // O nome leva o item, para o botão deste não se confundir com o de outro.
    await tela.clicar(
      tela.botao(`Reenviar mesmo assim — ${itemEm(Codigo.ALTERADO_NO_FORMULARIO).nome}`),
    );

    const zona = tela.tela.querySelector('ui-file-upload button');
    expect(zona).not.toBeNull();
    expect(document.activeElement).toBe(zona);
  });

  it('o item que saiu do formulário orienta a procurar o atendimento, sem reenvio', async () => {
    await abrir([umPedido()], abertoNaRevisao(1, DOCUMENTO_DA_RENDA));

    expect(tela.texto('ptl-item-pedido')).toContain(
      'Este item não aparece mais no seu formulário. Procure o atendimento do processo seletivo.',
    );
    expect(tela.botoesDeReenviar()).toEqual([]);
  });

  it('um arquivo subindo em um pedido faz esperar o outro do mesmo formulário', async () => {
    const pedidos = [umPedido(), umPedido({ pedidoId: 'pedido-2', itens: [RENDA] })];
    const documentos = [documentoDoItem(), { ...DOCUMENTO_DA_RENDA, arquivos: [arquivoNovo()] }];
    await abrir(pedidos, abertoNaRevisao(1, ...documentos));
    expect(tela.motivo(1)).toBe('');

    await tela.escolherArquivo();

    expect(tela.motivo(1)).toBe(
      'Aguarde o arquivo terminar de ser enviado ou removido para reenviar.',
    );
    await tela.clicar(tela.reenviar(1));
    tela.semPedidoDeReenvio('pedido-2');
    await tela.atender(tela.inicioDoArquivo(), ...recusaDaApi(422, 'Fora do prazo'));
    await tela.relerTudo(pedidos, abertoNaRevisao(1, ...documentos));
    expect(tela.motivo(1)).toBe('');
  });

  it('um reenvio em curso faz esperar o outro pedido e o envio de arquivos', async () => {
    const pedidos = [umPedido(), umPedido({ pedidoId: 'pedido-2', itens: [RENDA] })];
    const documentos = [COM_ARQUIVO, { ...DOCUMENTO_DA_RENDA, arquivos: [arquivoNovo()] }];
    await abrir(pedidos, abertoNaRevisao(1, ...documentos));

    await tela.clicar(tela.reenviar());

    expect(tela.motivo()).toBe('Reenviando os itens. Aguarde.');
    expect(tela.reenviar().getAttribute('aria-busy')).toBe('true');
    expect(tela.motivo(1)).toBe('Aguarde o fim do reenvio do outro pedido.');
    expect(
      tela.tela.querySelectorAll('ui-file-upload button.uni-uploader__drop:disabled'),
    ).toHaveLength(2);
    await tela.atender(tela.pedidoDeReenvio(), reciboDoReenvio(['item-1'], 2));
    await tela.relerTudo(
      [umPedido({ itens: [itemEm(Codigo.REENVIADO)] }), pedidos[1]],
      abertoNaRevisao(2, ...documentos),
    );

    await tela.clicar(tela.reenviar(1));
    const segundo = tela.pedidoDeReenvio('pedido-2');
    expect(segundo.request.headers.get('If-Match')).toBe('"revisao-2"');
    await tela.atender(segundo, reciboDoReenvio(['item-2'], 3));
    await tela.relerTudo(
      pedidos.map((pedido) => ({ ...pedido, itens: [itemEm(Codigo.REENVIADO)] })),
      abertoNaRevisao(3),
    );
  });

  it('o nome de cada botão de reenviar diz também o formulário e a data do pedido', async () => {
    const outraData = umPedido({ pedidoId: 'pedido-2', pedidoEm: '2027-02-03T14:30:00Z' });
    const outroFormulario = umPedido({
      pedidoId: 'pedido-3',
      formularioCodigo: 'SOCIOECONOMICO',
      formularioTitulo: 'Dados socioeconômicos',
    });
    tela = new PaginaDeReenvio();
    await tela.assentar();
    await tela.receberPedidos(umPedido(), outraData, outroFormulario);
    await tela.atender(tela.leituraDoFormulario('HABILITACAO'), abertoNaRevisao(1));
    await tela.atender(tela.leituraDoFormulario('SOCIOECONOMICO'), abertoNaRevisao(1));
    tela.responderListas();
    await tela.assentar();

    const visivel = 'Reenviar os itens deste pedido';
    expect(tela.botoesDeReenviar().map(textoDe)).toEqual([
      `${visivel} — Habilitação, pedido de 03/02/2027, 09:00, horário de Belém`,
      `${visivel} — Habilitação, pedido de 03/02/2027, 11:30, horário de Belém`,
      `${visivel} — Dados socioeconômicos, pedido de 03/02/2027, 09:00, horário de Belém`,
    ]);
    const [oculto] = tela.reenviar().querySelectorAll('.sr-only');
    expect(textoDe(tela.reenviar()).replace(textoDe(oculto), '').trim()).toBe(visivel);
  });

  it('a confirmação de saída só aparece com arquivo anexado e não reenviado', async () => {
    await abrir([umPedido()]);
    expect(tela.pagina.confirmarSaida()).toBe(true);

    await tela.anexar();
    await tela.relerTudo([umPedido()], abertoNaRevisao(2, COM_ARQUIVO));
    const saida = tela.pagina.confirmarSaida();
    await tela.assentar();

    expect(tela.texto('ptl-confirmacao-de-saida')).toContain('Sair sem reenviar?');
    await tela.clicar(tela.botao('Continuar nesta página'));
    expect(await saida).toBe(false);
  });

  it('não apresenta violação de acessibilidade com arquivo anexado nem com o reenvio recebido', async () => {
    await abrir([umPedido()], abertoNaRevisao(1, COM_ARQUIVO));
    expect(await tela.violacoes()).toEqual([]);

    await tela.clicar(tela.reenviar());
    await tela.atender(tela.pedidoDeReenvio(), reciboDoReenvio(['item-1'], 2));
    expect(await tela.violacoes()).toEqual([]);
    await tela.relerTudo([umPedido({ itens: [itemEm(Codigo.REENVIADO)] })], abertoNaRevisao(2));
  });
});
