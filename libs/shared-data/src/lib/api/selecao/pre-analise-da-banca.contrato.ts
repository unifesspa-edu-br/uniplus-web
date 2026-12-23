// Tipos escritos à mão enquanto a API não publica as rotas no contrato OpenAPI.

import type { RespostaDaConferencia } from './cadastro-aberto.contrato';

export interface ItemDoPedidoDeReenvioDto {
  /** Exatamente um dos dois identifica o que se pede: a exigência do documento ou o dado. */
  readonly exigenciaId?: string;
  readonly dadoCodigo?: string;
  /** Obrigatório quando a leitura o traz. */
  readonly ocorrenciaId?: string;
  /** De 1 a 500 caracteres. */
  readonly explicacao: string;
}

export interface PedidoDeReenvioDto {
  /** Um pedido é de um formulário só. */
  readonly formularioCodigo: string;
  readonly itens: readonly ItemDoPedidoDeReenvioDto[];
}

export interface PedidoDeReenvioRegistradoDto {
  readonly pedidoId: string;
  readonly itens: readonly { readonly itemDoPedidoId: string }[];
}

export interface ConclusaoDaPreAnaliseDto {
  readonly versaoDasMarcacoes?: string;
  /** Todas as marcações da lista, e não só as alteradas. */
  readonly marcacoes: readonly {
    readonly chave: string;
    readonly resposta: RespostaDaConferencia;
  }[];
}

export interface PreAnaliseConcluidaDto {
  readonly avaliacaoId: string;
  readonly situacao: 'CONCLUIDA';
  readonly registradoEm: string;
}

export interface PreAnaliseReabertaDto {
  readonly situacao: 'EM_ANALISE';
}
