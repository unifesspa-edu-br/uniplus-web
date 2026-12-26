import { computed, effect, type ElementRef, type Signal } from '@angular/core';

/** Leva o foco à recusa quando ela aparece, e não de novo enquanto ela continua na tela. */
export function focarAoAparecer(aviso: Signal<ElementRef<HTMLElement> | undefined>): void {
  const elemento = computed(() => aviso()?.nativeElement);
  effect(() => elemento()?.focus());
}
