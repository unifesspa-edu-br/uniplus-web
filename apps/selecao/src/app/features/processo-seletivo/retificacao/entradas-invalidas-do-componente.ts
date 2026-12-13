import { DestroyRef, inject } from '@angular/core';
import type { EntradasInvalidasDaRetificacao } from './entradas-invalidas-da-retificacao';

export function entradasInvalidasDoComponente(entradas?: EntradasInvalidasDaRetificacao) {
  const ids = new Set<string>();
  inject(DestroyRef).onDestroy(() => ids.forEach((id) => entradas?.limpar(id)));
  return {
    marcar(id: string, mensagem: string): void {
      ids.add(id);
      entradas?.marcar(id, mensagem);
    },
    limpar(id: string): void {
      ids.delete(id);
      entradas?.limpar(id);
    },
  };
}
