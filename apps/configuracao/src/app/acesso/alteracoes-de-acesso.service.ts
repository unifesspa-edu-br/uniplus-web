import { Injectable, signal } from '@angular/core';

/** Avisa que o módulo de acesso aceitou uma escrita; quem exibe dado derivado dela consulta de novo. */
@Injectable({ providedIn: 'root' })
export class AlteracoesDeAcesso {
  private readonly quantidadeConfirmada = signal(0);

  readonly alteracoesConfirmadas = this.quantidadeConfirmada.asReadonly();

  registrar(): void {
    this.quantidadeConfirmada.update((quantidade) => quantidade + 1);
  }
}
