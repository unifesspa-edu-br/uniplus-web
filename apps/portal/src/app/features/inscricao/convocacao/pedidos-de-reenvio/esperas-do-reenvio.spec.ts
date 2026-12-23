import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type PedidoDeReenvioDto,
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
} from './pagina-de-reenvio.testing';
import {
  FIM_POR_EXTENSO,
  URL_DOS_PEDIDOS,
  itemEm,
  umItem,
  umPedido,
} from './pedidos-de-reenvio.testing';

const PRORROGADO = '2027-02-06T02:59:00Z';
const PRIMEIRA_ESPERA = 1000;
const SEGUNDA_ESPERA = 2000;
const AVISO_DO_ITEM = 'ptl-item-pedido ui-alert .alert__body';
const EM_VERIFICACAO = documentoDoItem({ arquivos: [arquivoNovo(Arquivo.EM_VERIFICACAO)] });

describe('O que muda no servidor com a página dos pedidos aberta', () => {
  let tela: PaginaDeReenvio;

  afterEach(() => tela.encerrar());

  const soLer = async (...pedidos: PedidoDeReenvioDto[]): Promise<void> => {
    tela = new PaginaDeReenvio();
    await tela.assentar();
    await tela.receberPedidos(...pedidos);
  };

  it.each([
    Codigo.EM_VERIFICACAO,
    Codigo.REENVIADO,
    Codigo.PRAZO_ENCERRADO,
    Codigo.SUBSTITUIDO_POR_NOVO_PEDIDO,
  ])('com o item %s, nem lê o formulário nem oferece envio', async (codigo) => {
    await soLer(umPedido({ itens: [itemEm(codigo)] }));

    tela.semLeituraDoFormulario();
    expect(tela.tela.querySelector('insc-envio-do-documento')).toBeNull();
    expect(tela.botoesDeReenviar()).toEqual([]);
  });

  it('com item em verificação, relê os pedidos com esperas crescentes, sem ocupar o botão', async () => {
    await soLer(umPedido({ itens: [itemEm(Codigo.EM_VERIFICACAO)] }));

    await tela.assentar(PRIMEIRA_ESPERA);
    expect(tela.botao('Atualizar os prazos')?.getAttribute('aria-busy')).toBeNull();
    await tela.cairARede(tela.leituraDosPedidos());
    await tela.assentar(PRIMEIRA_ESPERA);
    tela.semPedido(URL_DOS_PEDIDOS);
    await tela.assentar(SEGUNDA_ESPERA - PRIMEIRA_ESPERA);
    await tela.receberPedidos(umPedido({ itens: [itemEm(Codigo.REENVIADO)] }));

    expect(tela.anuncio).toBe('Comprovante de residência: Reenviado.');
    await tela.assentar(60_000);
    tela.semPedido(URL_DOS_PEDIDOS);
  });

  it('o arquivo reenviado e recusado volta a poder ser trocado: relê o formulário e não move o foco', async () => {
    const outro = umItem({ itemDoPedidoId: 'item-2', documento: { exigenciaId: 'exigencia-2' } });
    const documentos = [documentoDoItem(), documentoDoItem({ exigenciaId: 'exigencia-2' })];
    tela = await PaginaDeReenvio.abrir(
      [umPedido({ itens: [itemEm(Codigo.EM_VERIFICACAO), outro] })],
      abertoNaRevisao(1, ...documentos),
    );
    const zona = tela.tela.querySelector<HTMLElement>('ui-file-upload button');
    zona?.focus();

    await tela.assentar(PRIMEIRA_ESPERA);
    const recusado = umItem({ recusadoNaVerificacaoEm: '2027-02-03T13:30:00Z' });
    await tela.relerTudo(
      [umPedido({ itens: [recusado, outro] })],
      abertoNaRevisao(1, ...documentos),
    );

    expect(tela.tela.querySelectorAll('insc-envio-do-documento')).toHaveLength(2);
    expect(tela.anuncio).toContain('foi recusado na verificação de segurança');
    expect(document.activeElement).toBe(zona);
  });

  it('com arquivo anexado em verificação, relê o formulário até sair o resultado', async () => {
    tela = await PaginaDeReenvio.abrir([umPedido()], abertoNaRevisao(1, EM_VERIFICACAO));

    await tela.assentar(PRIMEIRA_ESPERA);
    await tela.atender(tela.leituraDoFormulario(), abertoNaRevisao(1, EM_VERIFICACAO));
    await tela.assentar(SEGUNDA_ESPERA);
    await tela.atender(tela.leituraDoFormulario(), abertoNaRevisao(1, COM_ARQUIVO));

    expect(tela.texto('.uni-uploader__item')).toContain('Novo: só vale depois');
    await tela.assentar(60_000);
    tela.semLeituraDoFormulario();
  });

  it('a releitura da espera da verificação faz o reenvio esperar e sair com a versão relida', async () => {
    tela = await PaginaDeReenvio.abrir([umPedido()], abertoNaRevisao(1, EM_VERIFICACAO));
    expect(tela.motivo()).toBe('');

    await tela.assentar(PRIMEIRA_ESPERA);
    expect(tela.motivo()).toBe('Aguarde a atualização do formulário para reenviar.');
    await tela.clicar(tela.reenviar());
    tela.semPedidoDeReenvio();
    await tela.atender(tela.leituraDoFormulario(), abertoNaRevisao(2, COM_ARQUIVO));

    expect(tela.motivo()).toBe('');
    await tela.clicar(tela.reenviar());
    const pedido = tela.pedidoDeReenvio();
    expect(pedido.request.headers.get('If-Match')).toBe('"revisao-2"');
    await tela.atender(pedido, reciboDoReenvio(['item-1'], 2));
    await tela.relerTudo([umPedido({ itens: [itemEm(Codigo.REENVIADO)] })], abertoNaRevisao(3));
  });

  it.each([Codigo.PRAZO_ENCERRADO, Codigo.SUBSTITUIDO_POR_NOVO_PEDIDO])(
    'o item que passa a %s entre anexar e reenviar diz que o arquivo anexado não vale',
    async (codigo) => {
      tela = await PaginaDeReenvio.abrir([umPedido()]);
      await tela.anexar();
      await tela.relerTudo([umPedido()], abertoNaRevisao(2, COM_ARQUIVO));
      expect(tela.textos(AVISO_DO_ITEM)).toEqual([expect.stringContaining('ainda não reenviado')]);

      await tela.clicar(tela.botao('Atualizar os prazos'));
      await tela.receberPedidos(umPedido({ itens: [itemEm(codigo)] }));

      expect(tela.textos(AVISO_DO_ITEM)).toEqual([
        'O arquivo anexado não foi reenviado Ele não vale. Vale o que você enviou antes.',
      ]);
      expect(tela.botoesDeReenviar()).toEqual([]);
      expect(tela.pagina.confirmarSaida()).toBe(true);
    },
  );

  it('o prazo que termina sem arquivo anexado não fala de arquivo', async () => {
    tela = await PaginaDeReenvio.abrir([umPedido()]);

    await tela.clicar(tela.botao('Atualizar os prazos'));
    await tela.receberPedidos(umPedido({ itens: [itemEm(Codigo.PRAZO_ENCERRADO)] }));

    expect(tela.textos(AVISO_DO_ITEM)).toEqual([]);
  });

  it('o arquivo do item substituído ainda se reenvia pelo pedido mais novo do mesmo documento', async () => {
    tela = await PaginaDeReenvio.abrir([umPedido()], abertoNaRevisao(1, COM_ARQUIVO));
    const maisNovo = umPedido({
      pedidoId: 'pedido-2',
      itens: [umItem({ itemDoPedidoId: 'item-2' })],
    });

    await tela.clicar(tela.botao('Atualizar os prazos'));
    await tela.receberPedidos(
      umPedido({ itens: [itemEm(Codigo.SUBSTITUIDO_POR_NOVO_PEDIDO)] }),
      maisNovo,
    );

    expect(tela.textos(AVISO_DO_ITEM)).toEqual([expect.stringContaining('ainda não reenviado')]);
    expect(tela.motivo(1)).toBe('');
  });

  it('a espera da verificação não relê o formulário durante o envio de outro arquivo', async () => {
    tela = await PaginaDeReenvio.abrir([umPedido()], abertoNaRevisao(1, EM_VERIFICACAO));
    await tela.escolherArquivo();
    const inicio = tela.inicioDoArquivo();

    await tela.assentar(PRIMEIRA_ESPERA);

    tela.semLeituraDoFormulario();
    await tela.atender(inicio, ...recusaDaApi(422, 'Recusado'));
    await tela.relerTudo([umPedido()], abertoNaRevisao(2, COM_ARQUIVO));
  });

  it('o prazo que termina com o foco no envio devolve o foco ao título do item', async () => {
    tela = await PaginaDeReenvio.abrir([umPedido()]);
    tela.tela.querySelector<HTMLElement>('ui-file-upload button')?.focus();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));

    await tela.receberPedidos(umPedido({ itens: [itemEm(Codigo.PRAZO_ENCERRADO)] }));

    expect(tela.tela.querySelector('insc-envio-do-documento')).toBeNull();
    expect(document.activeElement).toBe(tela.tela.querySelector('h4'));
  });

  it('a prorrogação de um formulário não muda o prazo nem o envio do outro', async () => {
    const outro = umPedido({
      pedidoId: 'pedido-2',
      formularioCodigo: 'SOCIOECONOMICO',
      formularioTitulo: 'Dados socioeconômicos',
    });
    await soLer(umPedido(), outro);
    for (const codigo of ['HABILITACAO', 'SOCIOECONOMICO']) {
      await tela.atender(tela.leituraDoFormulario(codigo), abertoNaRevisao(1, COM_ARQUIVO));
    }
    tela.responderListas();
    await tela.assentar();

    await tela.clicar(tela.botao('Atualizar os prazos'));
    await tela.receberPedidos(umPedido({ fimDoPrazo: PRORROGADO }), outro);

    const [prorrogado, igual] = tela.textos('ptl-item-pedido ui-alert');
    expect(prorrogado).toContain('05/02/2027, 23:59, horário de Belém');
    expect(igual).toContain(FIM_POR_EXTENSO);
    expect(tela.anuncio).toBe(
      'O prazo de Habilitação agora termina em 05/02/2027, 23:59, horário de Belém.',
    );
    expect([tela.motivo(0), tela.motivo(1)]).toEqual(['', '']);
  });

  it('o formulário que não pôde ser lido mantém os itens na tela e oferece tentar de novo', async () => {
    await soLer(umPedido());
    tela.responderListas();
    await tela.cairARede(tela.leituraDoFormulario());

    expect(tela.textos('h4')).toEqual(['Comprovante de residência']);
    expect(tela.texto('[role="alert"]')).toContain('Envio dos arquivos: Habilitação');
    await tela.clicar(tela.botao('Tentar novamente'));
    await tela.atender(tela.leituraDoFormulario(), abertoNaRevisao(1));
    tela.responderListas();
    await tela.assentar();

    expect(tela.tela.querySelector('insc-envio-do-documento')).not.toBeNull();
  });
});
