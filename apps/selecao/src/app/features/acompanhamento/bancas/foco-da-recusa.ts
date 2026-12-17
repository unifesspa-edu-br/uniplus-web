import { Injector, afterNextRender } from '@angular/core';

/**
 * Depois de uma recusa, leva o foco ao primeiro aviso geral ou, sem ele, ao primeiro campo
 * recusado do diálogo, para quem usa leitor de tela ou teclado perceber a recusa. O foco só vai
 * depois de a tela mostrar a recusa; só o aviso geral e o campo marcado como inválido o recebem.
 */
export function levarOFocoARecusa(injector: Injector, idDoCorpo: string): void {
  afterNextRender(
    () =>
      document
        .getElementById(idDoCorpo)
        ?.querySelector<HTMLElement>('[data-recusa-geral], [aria-invalid="true"]')
        ?.focus(),
    { injector },
  );
}
