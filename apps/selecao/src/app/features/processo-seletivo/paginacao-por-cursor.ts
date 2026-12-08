import { computed, signal } from '@angular/core';
import { extractNextCursor, extractPrevCursor, type CursorPagina } from '@uniplus/shared-core/http';

export class PaginacaoPorCursor {
  readonly pagina = signal<CursorPagina | undefined>(undefined);
  readonly limite = signal(50);
  private readonly cursores = signal({
    anterior: extractPrevCursor(null),
    proximo: extractNextCursor(null),
  });
  readonly anterior = computed(() => this.cursores().anterior);
  readonly proximo = computed(() => this.cursores().proximo);

  consulta() {
    const pagina = this.pagina();
    return {
      cursor: pagina?.cursor,
      direction: pagina?.direction,
      limit: pagina === undefined ? this.limite() : undefined,
    };
  }

  atualizar(link: string | null): void {
    this.cursores.set({ anterior: extractPrevCursor(link), proximo: extractNextCursor(link) });
  }

  reiniciar(): void {
    this.pagina.set(undefined);
  }

  avancar(): boolean {
    const cursor = this.proximo();
    if (cursor === null) return false;
    this.pagina.set({ cursor, direction: 'next' });
    return true;
  }

  voltar(): boolean {
    const cursor = this.anterior();
    if (cursor === null) return false;
    this.pagina.set({ cursor, direction: 'prev' });
    return true;
  }

  trocarLimite(valor: number | null): boolean {
    if (valor === null || valor === this.limite()) return false;
    this.limite.set(valor);
    this.reiniciar();
    return true;
  }
}
