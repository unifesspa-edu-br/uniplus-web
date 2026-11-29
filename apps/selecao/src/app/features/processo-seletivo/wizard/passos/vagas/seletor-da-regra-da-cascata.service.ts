import { computed, effect, inject, Injectable, linkedSignal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';

import { ProcessoSeletivoStore } from '../../processo-seletivo.store';

@Injectable()
export class SeletorDaRegraDaCascata {
  private readonly store = inject(ProcessoSeletivoStore);
  readonly controle = new FormControl<string>('|', { nonNullable: true });
  private readonly valor = computed(() => {
    const selecao = this.store.draft().vagas.cascata;
    return selecao === null ? '|' : `${selecao.regraCodigo}|${selecao.regraVersao}`;
  });

  /**
   * Cada escolha da regra grava um objeto novo no rascunho; comparar pela referência, e não pelo
   * valor, faz a troca e a volta ao valor anterior contarem como duas mudanças.
   */
  private readonly escolhaDaRegra = computed(
    () => ({ geracao: this.store.geracao(), cascata: this.store.draft().vagas.cascata }),
    { equal: (a, b) => a.geracao === b.geracao && a.cascata === b.cascata },
  );

  /**
   * As causas com que a API recusou a regra escolhida. Ficam fora dos erros do controle porque o
   * controle é desabilitado durante a gravação e reabilitá-lo refaz a validação, que os apagaria.
   * Saem quando a regra escolhida muda ou quando o editor passa a tratar de outro processo, mesmo
   * que a regra volte depois ao valor recusado.
   */
  private readonly recusa = linkedSignal<unknown, string | null>({
    source: this.escolhaDaRegra,
    computation: () => null,
  });
  readonly recusaDaApi = this.recusa.asReadonly();

  marcarRecusa(texto: string): void {
    this.recusa.set(texto);
  }

  limparRecusa(): void {
    this.recusa.set(null);
  }

  private readonly controleSegueORascunho = effect(() => {
    const valor = this.valor();
    untracked(() => {
      if (this.controle.value !== valor) this.controle.setValue(valor, { emitEvent: false });
    });
  });

  private readonly controleSegueAEdicaoLiberada = effect(() => {
    const habilitado = this.store.aceitaEdicao();
    untracked(() => {
      if (habilitado && this.controle.disabled) this.controle.enable({ emitEvent: false });
      if (!habilitado && this.controle.enabled) this.controle.disable({ emitEvent: false });
    });
  });

  private readonly mudancasDoControle = this.controle.valueChanges
    .pipe(takeUntilDestroyed())
    .subscribe((valor) => this.escolher(valor));

  private escolher(valor: string): void {
    this.limparRecusa();
    const [codigo, versao] = valor.split('|');
    this.store.patchObjectSection('vagas', {
      cascata:
        codigo === '' || versao === undefined || versao === ''
          ? null
          : { regraCodigo: codigo, regraVersao: versao },
    });
  }
}
