import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type FormularioDaConvocacaoResumoDto,
  type ItemDoPedidoDeReenvioDto,
  SituacaoDoItemDoPedidoCodigo,
} from '@uniplus/shared-data/selecao';

import { ABERTO, comEnvio, reciboDoEnvio } from './convocacao.testing';
import {
  ATENDIDO,
  LAUDO,
  PaginaComDocumentos,
  abertoComDocumentos,
  documentoPedido,
  documentosDaFase,
} from './documentos-da-convocacao.testing';
import { semEspacos } from './formulario-da-convocacao.page.testing';
import {
  EXPLICACAO,
  itemEm,
  umItem,
  umPedido,
  umaConferencia,
} from './pedidos-de-reenvio/pedidos-de-reenvio.testing';

const PARA_A_ESCOLA = documentoPedido('Comprovante de escola pública', {
  exigenciaId: 'exigencia-da-escola',
  exigenciaDeEnvioId: `exigencia-${LAUDO}`,
  acoes: { podeEnviarArquivo: false },
  ...ATENDIDO,
});
const DOCUMENTOS = documentosDaFase(documentoPedido(LAUDO, ATENDIDO), PARA_A_ESCOLA);
const COM_ITENS: FormularioDaConvocacaoResumoDto = {
  ...comEnvio(ABERTO),
  aceitaEnvio: true,
  itensComPedidoDeReenvio: 1,
  itensAReenviar: 1,
};
const NAO_ACEITO: FormularioDaConvocacaoResumoDto = {
  ...COM_ITENS,
  aceitaEnvio: false,
  impedimentosDoEnvio: [{ codigo: 'uniplus.selecao.um', mensagem: 'Envio não aceito.' }],
};
const DA_ESCOLA = umItem({
  nome: 'Comprovante de escola pública',
  documento: { exigenciaId: 'exigencia-da-escola' },
});
const PEDIDO_SOBRE = 'Pedido sobre Comprovante de escola pública';

describe('o formulário aberto pelo item de um pedido de reenvio', () => {
  let pagina: PaginaComDocumentos;

  afterEach(() => pagina.encerrar());

  const abrir = async (resumo = COM_ITENS): Promise<void> => {
    pagina = await PaginaComDocumentos.abrir(
      abertoComDocumentos(1, { documentos: DOCUMENTOS, resumo }),
    );
  };
  const chegarPeloItem = async (
    item: ItemDoPedidoDeReenvioDto = DA_ESCOLA,
    apontado = item.itemDoPedidoId,
  ): Promise<void> => {
    pagina.fixture.componentRef.setInput('item', apontado);
    await pagina.assentar();
    await responderOsPedidos(item);
  };
  const responderOsPedidos = async (item: ItemDoPedidoDeReenvioDto): Promise<void> => {
    const lidos = umaConferencia([umPedido({ itens: [item] })]);
    for (const pedido of pagina.cenario.pedidosAbertosDeReenvio()) pedido.flush(lidos);
    await pagina.assentar();
    await pagina.assentar();
  };
  const cartaoComOPedido = (): string | null => {
    const pedido = pagina.tela.querySelector('insc-pedido-de-correcao');
    return pedido ? semEspacos(pedido.closest('li')?.querySelector('h4')) : null;
  };
  const focado = (): string => semEspacos(document.activeElement);

  it('leva ao documento que recebe o arquivo, com o motivo e o texto do pedido', async () => {
    await abrir();
    await chegarPeloItem();

    expect(focado()).toBe(LAUDO);
    expect(cartaoComOPedido()).toBe(LAUDO);
    const lido = semEspacos(pagina.tela.querySelector('insc-pedido-de-correcao'));
    expect(lido).toContain(PEDIDO_SOBRE);
    expect(lido).toContain('Motivo: Documento ilegível');
    expect(lido).toContain(EXPLICACAO);
    expect(pagina.anuncios()).not.toContain(EXPLICACAO);
  });

  it('só com o envio restrito aos pedidos, lê o pedido pelo item do endereço', async () => {
    const liberado = { nome: DA_ESCOLA.nome, documento: DA_ESCOLA.documento };
    await abrir({ ...COM_ITENS, itensLiberados: [liberado] });
    await chegarPeloItem();

    expect(cartaoComOPedido()).toBe(LAUDO);
  });

  it('sem texto de quem confere, mostra só o motivo', async () => {
    await abrir();
    await chegarPeloItem({ ...DA_ESCOLA, explicacao: undefined });

    const paragrafos = pagina.tela.querySelectorAll('insc-pedido-de-correcao p');
    expect(Array.from(paragrafos, semEspacos)).toEqual([
      PEDIDO_SOBRE,
      'Motivo: Documento ilegível',
    ]);
  });

  it.each([
    ['o item desconhecido', DA_ESCOLA, 'outro-item', COM_ITENS],
    [
      'o item de prazo encerrado',
      itemEm(SituacaoDoItemDoPedidoCodigo.PRAZO_ENCERRADO, { documento: DA_ESCOLA.documento }),
      'item-1',
      COM_ITENS,
    ],
    ['o envio não aceito', DA_ESCOLA, 'item-1', NAO_ACEITO],
  ])('%s abre o formulário normal, sem o pedido', async (_, item, apontado, resumo) => {
    await abrir(resumo);
    const antes = focado();
    await chegarPeloItem(item, apontado);

    expect(cartaoComOPedido()).toBeNull();
    expect(focado()).toBe(antes);
  });

  it('com a falha da leitura dos pedidos, o aviso segue com o link para eles', async () => {
    await abrir();
    pagina.fixture.componentRef.setInput('item', DA_ESCOLA.itemDoPedidoId);
    await pagina.assentar();
    for (const pedido of pagina.cenario.pedidosAbertosDeReenvio()) {
      pedido.flush('indisponível', { status: 500, statusText: 'Erro' });
    }
    await pagina.assentar();

    const aviso = pagina.alerta('Há itens para corrigir');
    expect(semEspacos(aviso?.querySelector('a'))).toBe('Ver os pedidos de reenvio');
    expect(cartaoComOPedido()).toBeNull();
  });

  it('não tira o foco de onde a pessoa já está', async () => {
    await abrir();
    const campo = pagina.tela.querySelector<HTMLInputElement>('input');
    campo?.focus();
    await chegarPeloItem();

    expect(document.activeElement).toBe(campo);
  });

  it('enviado o formulário, o pedido sai do cartão', async () => {
    await abrir();
    await chegarPeloItem();

    pagina.responder(pagina.enviar('Enviar de novo'), ...reciboDoEnvio(2, 2));
    await pagina.reler(abertoComDocumentos(2, { documentos: DOCUMENTOS, resumo: COM_ITENS }));
    await responderOsPedidos(
      itemEm(SituacaoDoItemDoPedidoCodigo.ALTERADO_NO_FORMULARIO, {
        documento: DA_ESCOLA.documento,
      }),
    );
    await pagina.irAosDocumentos();

    expect(cartaoComOPedido()).toBeNull();
  });

  it('não apresenta violação de acessibilidade com o pedido no cartão', async () => {
    await abrir();
    await chegarPeloItem();

    vi.useRealTimers();
    const { violations } = await axe.run(pagina.tela, { rules: { region: { enabled: false } } });
    expect(violations.map((v) => v.id)).toEqual([]);
  });
});
