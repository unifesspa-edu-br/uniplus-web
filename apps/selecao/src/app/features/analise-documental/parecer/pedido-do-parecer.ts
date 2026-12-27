import type {
  MarcacaoDaConferenciaRequest,
  PedidoDeParecerDto,
} from '@uniplus/shared-data/selecao';

import type { DecisaoNoPedido } from '../../comum-das-bancas/pedido-dos-documentos';
import type { ValoresDoParecer } from './formulario-do-parecer';

export interface DecisoesEConferencia {
  readonly itens: DecisaoNoPedido[];
  readonly chaves: readonly string[];
  /** Se o parecer leva o motivo e o texto do aceite. */
  readonly comAceite: boolean;
}

/** A ordem das marcações é a que as recusas apontam por posição. */
export function pedidoDoParecer(
  decisoes: DecisoesEConferencia,
  valores: ValoresDoParecer,
): PedidoDeParecerDto {
  return {
    ...aceiteDoPedido(decisoes, valores),
    itens: decisoes.itens,
    marcacoes: decisoes.chaves.flatMap((chave) => marcacaoDoPedido(chave, valores)),
  };
}

function aceiteDoPedido({ comAceite }: DecisoesEConferencia, valores: ValoresDoParecer) {
  return {
    motivoFavoravelId: (comAceite && valores.motivoFavoravelId) || null,
    textoDoAceite: (comAceite && valores.textoDoAceite.trim()) || null,
  };
}

function marcacaoDoPedido(
  chave: string,
  valores: ValoresDoParecer,
): MarcacaoDaConferenciaRequest[] {
  const resposta = valores.conferencia[chave];
  return resposta ? [{ chave, resposta }] : [];
}
