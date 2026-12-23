import {
  type IdentificacaoDaConvocacao,
  OrigemDoPedidoCodigo,
  type ItemDoPedidoDeReenvioDto,
  type ParecerPreliminarDto,
  type PedidoDeReenvioDto,
  type PedidosDeReenvioDto,
  SituacaoDoItemDoPedidoCodigo,
} from '@uniplus/shared-data/selecao';

import { FIM, INICIO, PEDIDO } from '../convocacao.testing';

export const CONVOCACAO_DOS_PEDIDOS: IdentificacaoDaConvocacao = {
  processoSeletivoId: PEDIDO.processoSeletivoId,
  convocacaoId: PEDIDO.convocacaoId,
};
export const URL_DOS_PEDIDOS = `http://api.teste/api/selecao/processos-seletivos/${PEDIDO.processoSeletivoId}/inscricao/convocacoes/${PEDIDO.convocacaoId}/pedidos-de-reenvio`;

export const FIM_POR_EXTENSO = '04/02/2027, 18:00, horário de Belém';
export const EXPLICACAO = 'A imagem está cortada. Envie a página inteira.';

export function umItem(ajustes: Partial<ItemDoPedidoDeReenvioDto> = {}): ItemDoPedidoDeReenvioDto {
  return {
    itemDoPedidoId: 'item-1',
    nome: 'Comprovante de residência',
    motivo: { codigo: 'DOCUMENTO_ILEGIVEL', descricao: 'Documento ilegível' },
    explicacao: EXPLICACAO,
    documento: { exigenciaId: 'exigencia-1' },
    situacao: { codigo: SituacaoDoItemDoPedidoCodigo.ABERTO, rotulo: 'Aberto' },
    ...ajustes,
  };
}

/** O item numa situação, com o rótulo que a API mandaria junto do código. */
export function itemEm(
  codigo: SituacaoDoItemDoPedidoCodigo,
  ajustes: Partial<ItemDoPedidoDeReenvioDto> = {},
): ItemDoPedidoDeReenvioDto {
  return umItem({ situacao: { codigo, rotulo: 'Rótulo da API' }, ...ajustes });
}

export function umPedido(ajustes: Partial<PedidoDeReenvioDto> = {}): PedidoDeReenvioDto {
  return {
    pedidoId: 'pedido-1',
    origem: { codigo: OrigemDoPedidoCodigo.PRE_ANALISE, rotulo: 'Pré-análise' },
    formularioCodigo: 'HABILITACAO',
    formularioTitulo: 'Habilitação',
    pedidoEm: INICIO,
    fimDoPrazo: FIM,
    itens: [umItem()],
    ...ajustes,
  };
}

export const TEXTO_DO_PARECER = 'A renda informada não confere com os comprovantes.';

export function umParecer(ajustes: Partial<ParecerPreliminarDto> = {}): ParecerPreliminarDto {
  return {
    etapaNome: 'Pré-análise documental',
    concluidaEm: INICIO,
    motivo: { codigo: 'RENDA_NAO_COMPROVADA', descricao: 'Renda não comprovada' },
    texto: TEXTO_DO_PARECER,
    ...ajustes,
  };
}

/** A resposta da leitura. */
export function umaConferencia(
  pedidos: readonly PedidoDeReenvioDto[] = [],
  pareceresPreliminares: readonly ParecerPreliminarDto[] = [],
): PedidosDeReenvioDto {
  return { pedidos, pareceresPreliminares };
}
