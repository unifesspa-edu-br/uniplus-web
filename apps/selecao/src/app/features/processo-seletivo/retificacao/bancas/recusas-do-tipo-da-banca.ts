import { destinoDaRecusaDaBanca } from './destino-da-recusa-da-banca';
import type { RecusaOrdenada } from '../../wizard/shared/recusas/ordem-das-recusas';

export function recusasDoTipoDaBanca(
  recusas: readonly RecusaOrdenada[],
): readonly RecusaOrdenada[] {
  return recusas.filter((recusa) => destinoDaRecusaDaBanca(recusa.codigo) === 'tipo');
}
