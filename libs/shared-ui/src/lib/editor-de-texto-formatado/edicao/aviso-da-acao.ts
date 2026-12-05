import { inject, Injectable, signal } from '@angular/core';
import { AGENDADOR_DO_EDITOR } from './avisos-do-editor';
import { RELOGIO_DO_EDITOR } from './relogio-do-editor';

const DURACAO_DA_MENSAGEM_REMOVIDA = 400;

type Faixa = { inicio: number; fim: number };

@Injectable()
export class AvisoDaAcao {
  readonly mensagem = signal('');
  private readonly agendador = inject(AGENDADOR_DO_EDITOR);
  private readonly relogio = inject(RELOGIO_DO_EDITOR);
  private cancelar?: () => void;
  private removida?: { texto: string; instante: number };
  private faixaDaRecusa?: Faixa;

  informar(texto: string, faixa?: Faixa): void {
    const repetida =
      this.mensagem() === texto ||
      (this.removida?.texto === texto &&
        this.relogio() - this.removida.instante < DURACAO_DA_MENSAGEM_REMOVIDA);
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
    if (texto) this.removida = { texto, instante: this.relogio() };
    this.mensagem.set('');
  }

  correspondeARecusa(faixa: Faixa): boolean {
    return this.faixaDaRecusa?.inicio === faixa.inicio && this.faixaDaRecusa?.fim === faixa.fim;
  }

  destruir(): void {
    this.limpar();
  }
}
