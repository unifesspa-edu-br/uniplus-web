import { FormArray, FormGroup } from '@angular/forms';

import type { EtapaForm } from '../cronograma-form';

export class SequenciaDasEtapas {
  constructor(private readonly etapas: FormArray<FormGroup<EtapaForm>>) {}

  /**
   * Troca a etapa de lugar, movendo o grupo inteiro.
   *
   * Move o controle em vez de trocar os valores entre dois: é o `id` que
   * critério de desempate e regra de eliminação referenciam, e recriar a etapa
   * numa posição diferente lhe daria outro identificador no servidor, deixando
   * essas regras apontando para uma etapa que deixou de existir.
   */
  mover(indice: number, direcao: -1 | 1): void {
    const destino = indice + direcao;
    // Índice negativo no FormArray conta do fim.
    if (destino < 0 || destino >= this.etapas.length) return;
    const atual = this.etapas.at(indice);
    if (atual === undefined) return;

    this.etapas.removeAt(indice, { emitEvent: false });
    this.etapas.insert(destino, atual, { emitEvent: false });
    this.renumerar();
  }

  /** Reescreve a posição das etapas de 1 a N, sem tocar nos identificadores. */
  renumerar(): void {
    this.numerar();
    this.etapas.updateValueAndValidity();
  }

  /** Numera sem emitir: a remoção da fase emite uma só vez, depois de tirar tudo o que era dela. */
  numerar(): void {
    for (const [posicao, grupo] of this.etapas.controls.entries()) {
      grupo.controls.ordem.setValue(posicao + 1, { emitEvent: false });
    }
  }
}
