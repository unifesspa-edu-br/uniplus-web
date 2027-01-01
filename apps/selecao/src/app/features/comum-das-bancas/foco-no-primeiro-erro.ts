import { afterNextRender, Injector } from '@angular/core';

/** Foca o primeiro campo com problema; sem nenhum, o resumo das recusas. */
export function focarOPrimeiroErro(id: string, injector: Injector): void {
  afterNextRender(
    () => {
      const corpo = document.getElementById(id);
      const campo = corpo?.querySelector<HTMLElement>(
        '[aria-invalid="true"], [data-erro-do-documento]',
      );
      (campo ?? corpo?.querySelector<HTMLElement>('[data-recusa-geral]'))?.focus();
    },
    { injector },
  );
}
