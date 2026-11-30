import { inject, Injectable } from '@angular/core';

import type { FaseDoCronograma } from '../../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';

@Injectable()
export class FasesNoServidor {
  private readonly store = inject(ProcessoSeletivoStore);

  readonly origens = this.store.fasesGravadas;

  registrarGravadas(fases: readonly FaseDoCronograma[]): void {
    this.origens.set(new Set(fases.map((fase) => fase.tipoFaseId)));
  }
}
