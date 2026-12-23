import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SituacaoDoItemDoPedidoCodigo as Codigo } from '@uniplus/shared-data/selecao';

import { recusaDaApi } from '../convocacao.testing';
import {
  COM_ARQUIVO,
  PaginaDeReenvio,
  abertoNaRevisao,
  arquivoNovo,
  documentoDoItem,
  reciboDoReenvio,
} from './pagina-de-reenvio.testing';
import { EXPLICACAO, itemEm, umItem, umPedido } from './pedidos-de-reenvio.testing';

const RECUSA = 'uniplus.selecao.pedido_de_reenvio';
const BASE_DAS_PAGINAS = 'https://exemplo.unifesspa.edu.br/erros/';
const FORA_DO_PRAZO = {
  code: 'uniplus.selecao.formulario_processo.envio_fora_do_prazo',
  message: 'O prazo de envio terminou.',
};
const RENDA = umItem({
  itemDoPedidoId: 'item-2',
  nome: 'Comprovante de renda',
  documento: { exigenciaId: 'exigencia-2' },
});
const RENDA_COM_ARQUIVO = documentoDoItem({
  exigenciaId: 'exigencia-2',
  nome: RENDA.nome,
  arquivos: [arquivoNovo()],
});

describe('Reenvio que não foi aceito', () => {
  const pedidos = [umPedido({ itens: [umItem(), RENDA] })];
  const aberto = (revisao: number) => abertoNaRevisao(revisao, COM_ARQUIVO, RENDA_COM_ARQUIVO);
  let tela: PaginaDeReenvio;
  let titulos: HTMLElement[];

  beforeEach(async () => {
    tela = await PaginaDeReenvio.abrir(pedidos, aberto(1));
    titulos = [...tela.tela.querySelectorAll('h4')];
    await tela.clicar(tela.reenviar());
  });

  afterEach(() => tela.encerrar());

  const recusar = (...errors: object[]): Promise<void> =>
    tela.atender(
      tela.pedidoDeReenvio(),
      ...recusaDaApi(422, 'O reenvio tem recusas', {
        type: `${BASE_DAS_PAGINAS}uniplus.selecao.validacao`,
        code: 'uniplus.selecao.validacao',
        errors,
      }),
    );
  const mensagem = (): Element | null => tela.tela.querySelector('ptl-resultado-do-reenvio');
  const chave = (pedido: ReturnType<PaginaDeReenvio['pedidoDeReenvio']>): string | null =>
    pedido.request.headers.get('Idempotency-Key');

  it('a recusa de um item fica junto dele, com código e página, e leva o foco ao título dele', async () => {
    await recusar({
      field: 'itens.item-2',
      code: `${RECUSA}.item_substituido`,
      message: 'Um pedido mais novo substituiu este item.',
    });

    const recusa = tela.tela
      .querySelectorAll('ptl-item-pedido')[1]
      .querySelector('ui-recusa-do-campo');
    expect(recusa?.textContent).toContain('Um pedido mais novo substituiu este item.');
    expect(recusa?.querySelector('code')?.textContent?.replace(/\s/g, '')).toBe(
      `${RECUSA}.item_substituido`,
    );
    expect(recusa?.querySelector('a')?.href).toBe(`${BASE_DAS_PAGINAS}${RECUSA}.item_substituido`);
    expect(document.activeElement).toBe(titulos[1]);
    expect(titulos[1].getAttribute('aria-describedby')).toBe(recusa?.id);
    expect(mensagem()?.textContent).toContain('Nenhum item foi reenviado');
    await tela.relerTudo(pedidos, aberto(1));
  });

  it('o pedido atendido em outra aba é dito com clareza, e a lista é relida', async () => {
    await recusar({
      field: 'itens.item-1',
      code: `${RECUSA}.item_ja_atendido`,
      message: 'Item já atendido.',
    });

    expect(tela.texto('ptl-item-pedido ui-recusa-do-campo')).toContain(
      'Este pedido já foi atendido. O novo envio já foi recebido.',
    );
    await tela.relerTudo([umPedido({ itens: [itemEm(Codigo.REENVIADO), RENDA] })], aberto(2));
    expect(tela.textos('.item__situacao')[0]).toContain('Reenviado');
  });

  it('o prazo que terminou antes do reenvio fica no início do pedido, com o foco', async () => {
    await recusar(FORA_DO_PRAZO);

    expect(mensagem()?.textContent).toContain(FORA_DO_PRAZO.message);
    expect(document.activeElement).toBe(mensagem());
    const encerrados = [umItem(), RENDA].map((item) => ({
      ...item,
      situacao: { codigo: Codigo.PRAZO_ENCERRADO, rotulo: 'Encerrado' },
    }));
    await tela.relerTudo([umPedido({ itens: encerrados })], aberto(1));

    expect(tela.tela.querySelector('insc-envio-do-documento')).toBeNull();
    expect(tela.botoesDeReenviar()).toEqual([]);
    expect(document.activeElement).toBe(mensagem());
    expect(tela.anuncio).toContain('O prazo terminou em');
    expect(tela.anuncio).not.toContain(EXPLICACAO);
  });

  it.each([
    ['nada a enviar', { field: 'itens', code: `${RECUSA}.nada_a_enviar`, message: 'Nada.' }],
    [
      'item desconhecido',
      { field: 'itens[0].itemDoPedidoId', code: `${RECUSA}.item_desconhecido`, message: 'Nada.' },
    ],
  ])('a recusa de %s fica no início do pedido, com o foco', async (_, erro) => {
    await recusar(erro);

    expect(mensagem()?.textContent).toContain('Nada.');
    expect(tela.tela.querySelector('ptl-item-pedido ui-recusa-do-campo')).toBeNull();
    expect(document.activeElement).toBe(mensagem());
    await tela.relerTudo(pedidos, aberto(1));
  });

  it('a recusa sem causas mostra o título da API', async () => {
    await tela.atender(tela.pedidoDeReenvio(), ...recusaDaApi(404, 'Pedido não encontrado'));

    expect(mensagem()?.textContent).toContain('Pedido não encontrado');
    await tela.relerTudo(pedidos, aberto(1));
  });

  it.each([
    [412, 'uniplus.selecao.inscricao.precondicao_falhou'],
    [409, 'uniplus.selecao.inscricao.conflito_de_concorrencia'],
  ])('com %i relê os dois, conserva os arquivos e não reenvia sozinho', async (status, code) => {
    await tela.atender(tela.pedidoDeReenvio(), ...recusaDaApi(status, 'Conflito', { code }));

    expect(mensagem()?.textContent).toContain('O formulário mudou em outra aba ou aparelho');
    expect(mensagem()?.textContent).toContain('Confira os itens e reenvie.');
    expect(document.activeElement).toBe(mensagem());
    expect(tela.motivo()).toBe('Aguarde a atualização do formulário para reenviar.');
    await tela.relerTudo(pedidos, aberto(2));
    tela.semPedidoDeReenvio();
    expect(tela.textos('.uni-uploader__item-name')).toHaveLength(2);

    await tela.clicar(tela.reenviar());
    const outro = tela.pedidoDeReenvio();
    expect(outro.request.headers.get('If-Match')).toBe('"revisao-2"');
    await tela.atender(outro, reciboDoReenvio(['item-1', 'item-2'], 2));
    await tela.relerTudo([umPedido({ itens: [itemEm(Codigo.REENVIADO)] })], abertoNaRevisao(3));
  });

  it('a releitura que falha depois do conflito impede o reenvio e oferece tentar de novo', async () => {
    const code = 'uniplus.selecao.inscricao.precondicao_falhou';
    await tela.atender(tela.pedidoDeReenvio(), ...recusaDaApi(412, 'Conflito', { code }));
    await tela.receberPedidos(...pedidos);
    await tela.cairARede(tela.leituraDoFormulario());

    expect(tela.motivo()).toBe('Para reenviar, use antes «Tentar novamente».');
    await tela.clicar(tela.botao('Tentar novamente'));
    await tela.atender(tela.leituraDoFormulario(), aberto(2));

    expect(tela.motivo()).toBe('');
  });

  it('sem resposta, repete com o mesmo corpo, a mesma versão e a mesma chave', async () => {
    const primeiro = tela.pedidoDeReenvio();
    await tela.cairARede(primeiro);

    expect(mensagem()?.textContent).toContain('Não foi possível confirmar o reenvio');
    expect(mensagem()?.textContent).toContain(
      'Tente de novo: se o primeiro tiver chegado, não será feito outro.',
    );
    expect(document.activeElement).toBe(mensagem());
    await tela.receberPedidos(...pedidos);
    tela.semLeituraDoFormulario();
    expect(
      tela.tela.querySelectorAll('ui-file-upload button.uni-uploader__drop:disabled'),
    ).toHaveLength(2);

    await tela.clicar(tela.reenviar());
    const segundo = tela.pedidoDeReenvio();
    expect(segundo.request.body).toEqual(primeiro.request.body);
    expect(segundo.request.headers.get('If-Match')).toBe(primeiro.request.headers.get('If-Match'));
    expect(chave(segundo)).toBe(chave(primeiro));
    expect(chave(segundo)).not.toBeNull();
    await tela.atender(segundo, reciboDoReenvio(['item-1', 'item-2'], 2));
    await tela.relerTudo([umPedido({ itens: [itemEm(Codigo.REENVIADO)] })], abertoNaRevisao(2));
  });

  it('sem resposta, mas recebido segundo a lista relida: não pede para repetir', async () => {
    await tela.cairARede(tela.pedidoDeReenvio());
    const reenviados = [umItem(), RENDA].map((item) => ({
      ...item,
      situacao: { codigo: Codigo.REENVIADO, rotulo: 'Reenviado' },
      numeroDoComprovante: 4,
    }));

    await tela.relerTudo([umPedido({ itens: reenviados })], abertoNaRevisao(2));

    expect(mensagem()?.textContent).toContain('Itens recebidos');
    expect(tela.texto('ptl-resultado-do-reenvio a')).toContain('Ver comprovante 4');
    expect(document.activeElement).toBe(titulos[0]);
    expect(tela.botoesDeReenviar()).toEqual([]);
  });

  it('sem resposta e com o prazo já terminado, não oferece repetir', async () => {
    await tela.cairARede(tela.pedidoDeReenvio());
    const encerrados = [umItem(), RENDA].map((item) => ({
      ...item,
      situacao: { codigo: Codigo.PRAZO_ENCERRADO, rotulo: 'Encerrado' },
    }));

    await tela.relerTudo([umPedido({ itens: encerrados })], aberto(1));

    expect(mensagem()).toBeNull();
    expect(tela.botoesDeReenviar()).toEqual([]);
  });

  it('a resposta que a tela não entende é registrada sem o conteúdo e fica sem confirmação', async () => {
    await tela.atender(tela.pedidoDeReenvio(), null);

    expect(mensagem()?.textContent).toContain('Não foi possível confirmar o reenvio');
    expect(tela.erros.handleError.mock.calls).toEqual([
      [new Error('Não foi possível ler a resposta do reenvio.')],
    ]);
    await tela.receberPedidos(...pedidos);
  });

  it('anexar outro arquivo tira da tela a recusa anterior', async () => {
    await recusar({ field: 'itens.item-1', code: `${RECUSA}.nada_a_enviar`, message: 'Nada.' });
    await tela.relerTudo(pedidos, aberto(1));

    await tela.anexar();

    expect(mensagem()).toBeNull();
    expect(tela.tela.querySelector('ptl-item-pedido ui-recusa-do-campo')).toBeNull();
    await tela.relerTudo(pedidos, aberto(2));
  });
});
