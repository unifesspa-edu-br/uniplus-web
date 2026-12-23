/*
 * Tipos escritos à mão enquanto a especificação da API não traz os pedidos de reenvio, com os nomes que
 * os gerados terão. Quando ela trouxer, este arquivo sai e cada nome passa a vir do esquema.
 */

export enum SituacaoDoItemDoPedidoCodigo {
  ABERTO = 'ABERTO',
  ALTERADO_NO_FORMULARIO = 'ALTERADO_NO_FORMULARIO',
  EM_VERIFICACAO = 'EM_VERIFICACAO',
  REENVIADO = 'REENVIADO',
  PRAZO_ENCERRADO = 'PRAZO_ENCERRADO',
  SUBSTITUIDO_POR_NOVO_PEDIDO = 'SUBSTITUIDO_POR_NOVO_PEDIDO',
}

/** Um documento ou um dado que a análise pediu de volta. O campo que não se aplica não vem. */
export interface ItemDoPedidoDeReenvioDto {
  readonly itemDoPedidoId: string;
  readonly nome: string;
  /** Texto escrito por quem analisa. Pode revelar dado sensível da pessoa. */
  readonly explicacao: string;
  readonly documento?: { readonly exigenciaId: string };
  readonly dado?: { readonly codigo: string; readonly grupoCodigo?: string };
  /** A pessoa da família de quem é o item; não vem quando ele é de quem se inscreveu. */
  readonly pessoa?: { readonly ocorrenciaId: string; readonly rotulo: string };
  readonly situacao: { readonly codigo: SituacaoDoItemDoPedidoCodigo; readonly rotulo: string };
  readonly recebidoEm?: string;
  readonly recusadoNaVerificacaoEm?: string;
  readonly numeroDoComprovante?: number;
}

/** O que a análise pediu de uma vez, sobre um formulário e com um prazo. */
export interface PedidoDeReenvioDto {
  readonly pedidoId: string;
  readonly formularioCodigo: string;
  readonly formularioTitulo?: string;
  readonly pedidoEm: string;
  readonly fimDoPrazo: string;
  readonly itens: readonly ItemDoPedidoDeReenvioDto[];
}
