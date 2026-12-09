import { ModelSignal, untracked } from '@angular/core';

export class FechamentoDeDialogo {
  /** `close()` devolve o foco na hora e entrega o evento depois, com o fechamento já concluído. */
  private fechamentosJaConcluidos = 0;

  constructor(
    private readonly visible: ModelSignal<boolean>,
    private readonly concluir: () => void,
  ) {}

  fechar(elemento: HTMLDialogElement): void {
    if (!elemento.open) return;
    if (typeof elemento.close === 'function') {
      this.fechamentosJaConcluidos++;
      elemento.close();
    } else {
      elemento.removeAttribute('open');
    }
    untracked(this.concluir);
  }

  tratarAvisoDeFechamento(): void {
    if (this.fechamentosJaConcluidos > 0) {
      this.fechamentosJaConcluidos--;
      return;
    }
    if (this.visible()) this.visible.set(false);
    this.concluir();
  }
}
