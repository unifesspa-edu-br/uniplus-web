import type { RecusaOrdenada } from '../../wizard/shared/recusas/ordem-das-recusas';

export function recusasDoTipoDaBanca(
  recusas: readonly RecusaOrdenada[],
): readonly RecusaOrdenada[] {
  return recusas.filter((recusa) => recusa.codigo === 'banca.papel_incompativel_com_a_conferencia');
}
