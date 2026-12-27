import type { UiSelectOption } from '@uniplus/shared-ui/components';

import type { MotivoDaDecisao } from './documento-a-decidir';

/** O texto escolhido reaparece abaixo do campo: o motivo longo é cortado na largura dele. */
export function opcoesDosMotivos(
  motivos: readonly (MotivoDaDecisao | { readonly motivoId: string; readonly descricao: string })[],
): UiSelectOption[] {
  return motivos.map((motivo) => ({
    value: 'motivoId' in motivo ? motivo.motivoId : motivo.motivoDeDecisaoId,
    label: motivo.descricao,
    description: motivo.descricao,
  }));
}
