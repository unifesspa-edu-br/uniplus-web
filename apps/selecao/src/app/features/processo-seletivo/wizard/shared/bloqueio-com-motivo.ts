import { computed, type Signal } from '@angular/core';
import {
  primeiroMotivoAtivo,
  type RazaoDaIndisponibilidade,
} from './motivo-da-indisponibilidade/primeiro-motivo-ativo';

export function bloqueioComMotivo(razoes: readonly RazaoDaIndisponibilidade<string | null>[]): {
  bloqueado: Signal<boolean>;
  motivo: Signal<string | null>;
} {
  return {
    bloqueado: computed(() => razoes.some((razao) => razao.ativa())),
    motivo: computed(() => primeiroMotivoAtivo(razoes)),
  };
}
