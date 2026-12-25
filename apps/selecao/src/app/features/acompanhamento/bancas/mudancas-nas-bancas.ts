import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';

/**
 * Avisa as leituras da aba de que as bancas de uma fase mudaram, para as que mostram as mesmas
 * bancas não divergirem. Provido pela aba.
 */
@Injectable()
export class MudancasNasBancas {
  private readonly versoes = signal<Readonly<Record<string, number>>>({});

  registrar(faseId: string): void {
    this.versoes.update((atual) => ({ ...atual, [faseId]: (atual[faseId] ?? 0) + 1 }));
  }

  versaoDaFase(faseId: string): number {
    return this.versoes()[faseId] ?? 0;
  }
}

/** Relê a fase a cada mudança registrada nela. Chamar em contexto de injeção. */
export function relerQuandoAsBancasMudarem(faseId: () => string, reler: () => void): void {
  const mudancas = inject(MudancasNasBancas, { optional: true });
  if (mudancas === null) return;
  const versao = computed(() => mudancas.versaoDaFase(faseId()));
  effect(() => {
    if (versao() > 0) untracked(reler);
  });
}
