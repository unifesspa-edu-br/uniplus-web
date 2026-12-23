import {
  type IdentificacaoDaConvocacao,
  type ItemDoPedidoDeReenvioDto,
  type PedidoDeReenvioDto,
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
    formularioCodigo: 'HABILITACAO',
    formularioTitulo: 'Habilitação',
    pedidoEm: INICIO,
    fimDoPrazo: FIM,
    itens: [umItem()],
    ...ajustes,
  };
}
