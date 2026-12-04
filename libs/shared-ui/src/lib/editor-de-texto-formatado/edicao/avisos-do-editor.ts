import { inject, Injectable, InjectionToken, signal } from '@angular/core';
import { lerTexto } from '@uniplus/shared-ui/texto-formatado';
import type { AvisoDeMarcacao } from '@uniplus/shared-ui/texto-formatado';

export interface AgendadorDoEditor {
  agendar(fn: () => void, ms: number): () => void;
}

export const AGENDADOR_DO_EDITOR = new InjectionToken<AgendadorDoEditor>('Agendador do editor', {
  factory: () => ({
    agendar: (fn, ms) => {
      const id = setTimeout(fn, ms);
      return () => clearTimeout(id);
    },
  }),
});

function avisosDistintos(avisos: AvisoDeMarcacao[]): AvisoDeMarcacao[] {
  const vistos = new Set<string>();
  return avisos.filter(({ linha, mensagem }) => {
    const chave = JSON.stringify([linha, mensagem]);
    if (vistos.has(chave)) return false;
    vistos.add(chave);
    return true;
  });
}

@Injectable()
export class AvisosDoEditor {
  readonly avisos = signal<AvisoDeMarcacao[]>([]);
  private readonly agendador = inject(AGENDADOR_DO_EDITOR);
  private cancelar?: () => void;

  atualizar(texto: string): void {
    this.cancelar?.();
    if (!texto) {
      this.avisos.set([]);
      return;
    }
    this.cancelar = this.agendador.agendar(
      () => this.avisos.set(avisosDistintos(lerTexto(texto).avisos)),
      600,
    );
  }

  destruir(): void {
    this.cancelar?.();
  }
}
