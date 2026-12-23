import type { CanDeactivateFn } from '@angular/router';

export const saidaComTextoNaoEnviadoGuard: CanDeactivateFn<{ confirmarSaida(): boolean }> = (
  pagina,
) => pagina.confirmarSaida();
