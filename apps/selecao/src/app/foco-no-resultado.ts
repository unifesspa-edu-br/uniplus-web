import { afterNextRender, type Injector } from '@angular/core';

/**
 * Leva o foco ao resultado de um ato: o botão acionado pode ter saído da tela. Quem já foi para
 * outro controle enquanto o pedido corria continua onde está.
 */
export function focarOResultado(
  acionado: Element | null,
  destino: () => HTMLElement,
  injector: Injector,
): void {
  const atual = document.activeElement;
  if (atual !== acionado && atual !== document.body) return;
  afterNextRender(() => destino().focus(), { injector });
}
