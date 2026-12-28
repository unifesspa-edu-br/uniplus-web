import { afterNextRender, type Injector } from '@angular/core';
import { levarOPrimeiroAvisoAVista } from '@uniplus/shared-ui/components';

export function primeiroCampoInvalido(host: HTMLElement): HTMLElement | null {
  return host.querySelector<HTMLElement>('[aria-invalid="true"]');
}

export function focarAvisoDaPublicacao(
  host: HTMLElement,
  injector: Injector,
  alvo: () => HTMLElement | null | undefined,
): void {
  afterNextRender(
    () => {
      alvo()?.focus();
      levarOPrimeiroAvisoAVista(host);
    },
    { injector },
  );
}
