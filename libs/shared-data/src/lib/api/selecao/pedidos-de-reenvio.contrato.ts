/*
 * Tipos escritos à mão enquanto a especificação da API não traz os pedidos de reenvio, com os nomes que
 * os gerados terão. Quando ela trouxer, este arquivo sai e cada nome passa a vir do esquema.
 */

export enum SituacaoDoItemDoPedidoCodigo {
  ABERTO = 'ABERTO',
  ALTERADO_NO_FORMULARIO = 'ALTERADO_NO_FORMULARIO',
  PRAZO_ENCERRADO = 'PRAZO_ENCERRADO',
  SUBSTITUIDO_POR_NOVO_PEDIDO = 'SUBSTITUIDO_POR_NOVO_PEDIDO',
}

/** Um documento ou um dado que se pede de volta. O campo que não se aplica não vem. */
export interface ItemDoPedidoDeReenvioDto {
  readonly itemDoPedidoId: string;
  readonly nome: string;
  /** Vem sempre no pedido da pré-análise. */
  readonly motivo?: MotivoDoPedidoDto;
  /** Texto de quem confere, que pode não vir. Pode revelar dado sensível da pessoa. */
  readonly explicacao?: string;
  readonly documento?: { readonly exigenciaId: string };
  readonly dado?: { readonly codigo: string; readonly grupoCodigo?: string };
  /** A pessoa da família de quem é o item; não vem quando ele é de quem se inscreveu. */
  readonly pessoa?: { readonly ocorrenciaId: string; readonly rotulo: string };
  readonly situacao: { readonly codigo: SituacaoDoItemDoPedidoCodigo; readonly rotulo: string };
}

export interface MotivoDoPedidoDto {
  readonly codigo: string;
  readonly descricao: string;
}

/** A etapa de quem pediu. A pessoa corrige o pedido da pré-análise pelo envio comum do formulário. */
export enum OrigemDoPedidoCodigo {
  PRE_ANALISE = 'PRE_ANALISE',
}

/** O que se pediu de uma vez, sobre um formulário e com um prazo. */
export interface PedidoDeReenvioDto {
  readonly pedidoId: string;
  readonly origem: { readonly codigo: OrigemDoPedidoCodigo; readonly rotulo: string };
  readonly formularioCodigo: string;
  readonly formularioTitulo?: string;
  readonly pedidoEm: string;
  /** Não vem quando o formulário já não está na versão do edital. */
  readonly fimDoPrazo?: string;
  readonly itens: readonly ItemDoPedidoDeReenvioDto[];
}

/** A opinião de quem fez a pré-análise, que não é decisão sobre a convocação. */
export interface ParecerPreliminarDto {
  readonly etapaNome: string;
  readonly concluidaEm: string;
  readonly motivo: MotivoDoPedidoDto;
  /** Pode revelar dado sensível da pessoa. */
  readonly texto?: string;
}

/** O que a pré-análise concluída entrega à pessoa numa convocação. Sem nada, as listas vêm vazias. */
export interface PedidosDeReenvioDto {
  readonly pedidos: readonly PedidoDeReenvioDto[];
  readonly pareceresPreliminares: readonly ParecerPreliminarDto[];
}

/**
 * Quantos itens do formulário se pediu de volta, sem dizer quais. Ausentes enquanto a API não publica
 * a contagem.
 */
export interface ReenvioNoResumoDoFormulario {
  /** Todos os pedidos, inclusive os já atendidos e os de prazo encerrado. */
  readonly itensComPedidoDeReenvio?: number;
  /** Só os que a pessoa ainda pode e precisa corrigir. */
  readonly itensAReenviar?: number;
}

/** Um documento ou um dado que a pessoa ainda pode mudar, endereçado como o item de um pedido. */
export type ItemLiberadoDto = Pick<
  ItemDoPedidoDeReenvioDto,
  'nome' | 'documento' | 'dado' | 'pessoa'
>;

/**
 * Se a API aceitaria o envio do formulário agora, e com que mudanças. Ausentes enquanto ela não
 * publica. O «sim» não garante o envio, que pode ser recusado.
 */
export interface AceiteNoResumoDoFormulario {
  readonly aceitaEnvio?: boolean;
  /** Vazia quando o envio é aceito. */
  readonly impedimentosDoEnvio?: readonly { readonly codigo: string; readonly mensagem: string }[];
  /** Quando vem com itens, o envio só é aceito com mudança neles. */
  readonly itensLiberados?: readonly ItemLiberadoDto[];
}
