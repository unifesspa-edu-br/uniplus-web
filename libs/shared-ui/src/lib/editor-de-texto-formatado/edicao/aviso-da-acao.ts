import { inject, Injectable, signal } from '@angular/core';
import { AGENDADOR_DO_EDITOR } from './avisos-do-editor';

@Injectable()
export class AvisoDaAcao {
  readonly mensagem = signal('');
  private readonly agendador = inject(AGENDADOR_DO_EDITOR);
  private cancelar?: () => void;
  private removida?: { texto: string };

  informar(texto: string): void {
    const repetida = this.mensagem() === texto || this.removida?.texto === texto;
    this.limpar();
    if (!repetida) return this.mensagem.set(texto);
    this.cancelar = this.agendador.agendar(() => this.mensagem.set(texto), 100);
  }

  limpar(): void {
    this.cancelar?.();
    this.cancelar = undefined;
    const texto = this.mensagem();
    if (texto) {
      const removida = { texto };
      this.removida = removida;
      queueMicrotask(() => {
        if (this.removida === removida) this.removida = undefined;
      });
    }
    this.mensagem.set('');
  }

  destruir(): void {
    this.limpar();
  }
}
