import { computed, type Signal } from '@angular/core';
import {
  primeiroMotivoAtivo,
  type RazaoDaIndisponibilidade,
} from './motivo-da-indisponibilidade/primeiro-motivo-ativo';

export function bloqueioComMotivo(razoes: readonly RazaoDaIndisponibilidade[]): {
  bloqueado: Signal<boolean>;
  motivo: Signal<string | null>;
} {
  const bloqueio = computed(() => bloqueioDoMomento(razoes));
  return {
    bloqueado: computed(() => bloqueio().bloqueado),
    motivo: computed(() => bloqueio().motivo),
  };
}

export function bloqueioDoMomento(razoes: readonly RazaoDaIndisponibilidade[]): {
  bloqueado: boolean;
  motivo: string | null;
} {
  return {
    bloqueado: razoes.some((razao) => razao.ativa()),
    motivo: primeiroMotivoAtivo(razoes),
  };
}
