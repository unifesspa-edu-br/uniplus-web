import { inject, Injectable, signal } from '@angular/core';
import { AGENDADOR_DO_EDITOR } from './avisos-do-editor';

type Faixa = { inicio: number; fim: number };

@Injectable()
export class AvisoDaAcao {
  readonly mensagem = signal('');
  private readonly agendador = inject(AGENDADOR_DO_EDITOR);
  private cancelar?: () => void;
  private removida?: { texto: string };
  private faixaDaRecusa?: Faixa;

  informar(texto: string, faixa?: Faixa): void {
    const repetida = this.mensagem() === texto || this.removida?.texto === texto;
    this.limpar();
    this.faixaDaRecusa = faixa && { inicio: faixa.inicio, fim: faixa.fim };
    if (!repetida) return this.mensagem.set(texto);
    this.cancelar = this.agendador.agendar(() => this.mensagem.set(texto), 100);
  }

  limpar(): void {
    this.faixaDaRecusa = undefined;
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

  correspondeARecusa(faixa: Faixa): boolean {
    return this.faixaDaRecusa?.inicio === faixa.inicio && this.faixaDaRecusa?.fim === faixa.fim;
  }

  destruir(): void {
    this.limpar();
  }
}
