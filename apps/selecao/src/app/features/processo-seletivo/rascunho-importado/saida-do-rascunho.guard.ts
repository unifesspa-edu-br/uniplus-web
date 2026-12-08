import type { CanDeactivateFn } from '@angular/router';

export const saidaDoRascunhoGuard: CanDeactivateFn<{ podeSair(): boolean }> = (pagina) =>
  pagina.podeSair();
