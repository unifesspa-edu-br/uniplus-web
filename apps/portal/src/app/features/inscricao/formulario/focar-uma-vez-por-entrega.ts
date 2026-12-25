import { afterRenderEffect, type ElementRef } from '@angular/core';

/**
 * Põe o foco no alvo uma vez por entrega, quando ele está na tela. O alvo que sai e volta sem entrega
 * nova não o retoma, para não tirar o foco de onde a pessoa está. Sem entrega, `null`.
 */
export function focarUmaVezPorEntrega(
  entrega: () => readonly unknown[] | null,
  alvo: () => ElementRef<HTMLElement> | undefined,
): void {
  let focada: readonly unknown[] = [];
  afterRenderEffect(() => {
    const partes = entrega();
    const elemento = alvo()?.nativeElement;
    if (!partes || !elemento || partes.every((parte, i) => parte === focada[i])) return;
    focada = partes;
    elemento.focus();
  });
}
