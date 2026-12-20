import { computed, inject, type Signal } from '@angular/core';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from './motivo-atual-da-edicao-do-processo';

export interface ParadaDaEdicaoDoPasso {
  readonly parada: Signal<boolean>;
  readonly idDoMotivo: Signal<string | null>;
}

export function paradaDaEdicaoDoPasso(): ParadaDaEdicaoDoPasso {
  const store = inject(ProcessoSeletivoStore);
  const motivo = inject(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO);
  return {
    parada: computed(() => !store.aceitaEdicao()),
    idDoMotivo: computed(() => (!store.emConsulta() && !store.aceitaEdicao() ? motivo() : null)),
  };
}
