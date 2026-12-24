import type { MotivoOferecidoABancaDto } from '@uniplus/shared-data/selecao';
import type { UiSelectOption } from '@uniplus/shared-ui/components';

/** O texto escolhido reaparece abaixo do campo: o motivo longo é cortado na largura dele. */
export function opcoesDosMotivos(motivos: readonly MotivoOferecidoABancaDto[]): UiSelectOption[] {
  return motivos.map((motivo) => ({
    value: motivo.motivoDeDecisaoId,
    label: motivo.descricao,
    description: motivo.descricao,
  }));
}
