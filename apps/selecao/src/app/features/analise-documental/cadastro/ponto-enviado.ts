import type { PedidoDeReenvioFeitoDto } from '@uniplus/shared-data/selecao';

/** Um documento ou um dado que a pessoa candidata enviou, como ponto de um pedido de reenvio. */
export interface PontoEnviado {
  /** Como as mensagens o citam, com a pessoa da família quando há. */
  readonly titulo: string;
  /** Sem o formulário ou sem o identificador não se pede reenvio. */
  readonly formularioCodigo?: string;
  /** A exigência do documento, mesmo a que ainda não tem arquivo. */
  readonly exigenciaId?: string;
  readonly dadoCodigo?: string;
  readonly ocorrenciaId?: string;
  /** Os pedidos já feitos, do mais recente ao mais antigo. */
  readonly pedidos: readonly PedidoDeReenvioFeitoDto[];
}
