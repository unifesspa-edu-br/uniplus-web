import type { IdentificacaoDaConvocacao } from '@uniplus/shared-data/selecao';

import { rotaDoFormulario } from '../rota-do-formulario';

export interface LinkDoPedido {
  readonly nome: string;
  readonly rota: readonly string[];
}

export interface LinkDoDocumento {
  readonly rota: readonly string[];
  /** Só o identificador do item: ele não revela o que foi pedido nem de quem. */
  readonly consulta: { readonly item: string };
}

/** O formulário de uma convocação, para montar os endereços que saem dele. */
export interface Destino {
  readonly convocacao: IdentificacaoDaConvocacao;
  readonly codigo: string;
}

export function linkDoFormulario(destino: Destino, titulo: string): LinkDoPedido {
  return { nome: `Abrir o formulário: ${titulo}`, rota: rotaDoDestino(destino) };
}

export function linkDoDocumento(
  destino: Destino,
  { itemDoPedidoId }: { readonly itemDoPedidoId: string },
): LinkDoDocumento {
  return { rota: rotaDoDestino(destino), consulta: { item: itemDoPedidoId } };
}

function rotaDoDestino({ convocacao, codigo }: Destino): readonly string[] {
  return rotaDoFormulario({ ...convocacao, formularioCodigo: codigo });
}
