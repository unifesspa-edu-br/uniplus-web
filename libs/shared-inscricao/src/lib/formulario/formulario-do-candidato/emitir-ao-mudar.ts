import { effect, type OutputEmitterRef, untracked } from '@angular/core';

export function emitirAoMudar<T>(fonte: () => T, saida: OutputEmitterRef<T>): void {
  effect(() => {
    const valor = fonte();
    untracked(() => saida.emit(valor));
  });
}
