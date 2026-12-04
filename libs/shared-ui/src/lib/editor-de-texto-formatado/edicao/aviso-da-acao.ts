import { inject, Injectable, signal } from '@angular/core';
import { AGENDADOR_DO_EDITOR } from './avisos-do-editor';

@Injectable()
export class AvisoDaAcao {
  readonly mensagem = signal('');
  private readonly agendador = inject(AGENDADOR_DO_EDITOR);
  private cancelar?: () => void;

  informar(texto: string): void {
    const repetida = this.mensagem() === texto;
    this.limpar();
    if (!repetida) return this.mensagem.set(texto);
    this.cancelar = this.agendador.agendar(() => this.mensagem.set(texto), 100);
  }

  limpar(): void {
    this.cancelar?.();
    this.cancelar = undefined;
    this.mensagem.set('');
  }

  destruir(): void {
    this.limpar();
  }
}
