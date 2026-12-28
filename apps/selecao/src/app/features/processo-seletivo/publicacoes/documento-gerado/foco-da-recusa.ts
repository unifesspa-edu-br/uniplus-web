import { computed, effect, inject, ElementRef, type Signal } from '@angular/core';

/**
 * Leva o foco à recusa quando ela aparece, e não de novo enquanto ela continua na tela. Quem já
 * levou o foco para fora da seção não é interrompido: a recusa só é anunciada.
 */
export function focarAoAparecer(
  aviso: Signal<ElementRef<HTMLElement> | undefined>,
  campo?: Signal<ElementRef<HTMLElement> | undefined>,
): void {
  const secao = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  const elemento = computed(() => aviso()?.nativeElement);
  effect(() => {
    const alvo = elemento();
    const { activeElement, body } = secao.ownerDocument;
    if (alvo && (activeElement === body || secao.contains(activeElement)))
      (campo?.()?.nativeElement ?? alvo).focus();
  });
}
