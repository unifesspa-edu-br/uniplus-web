import { DOCUMENT } from '@angular/common';
import { DestroyRef, computed, effect, inject, signal, type Signal } from '@angular/core';
import { RELOGIO } from '@uniplus/shared-core/relogio';

/** A maior espera que o `setTimeout` aceita: acima dela, dispararia na hora. */
const MAIOR_ESPERA_MS = 2_147_483_647;

/** Se o instante já passou, inclusive o que passa com a tela aberta. Chamar em contexto de injeção. */
export function acompanharInstante(instante: () => string | undefined): Signal<boolean> {
  const relogio = inject(RELOGIO);
  const conferencia = signal(0);
  const conferir = () => conferencia.update((vez) => vez + 1);
  const falta = computed(() => {
    conferencia();
    const alvo = instante();
    return alvo === undefined ? null : Date.parse(alvo) - relogio().getTime();
  });
  esperar(falta, conferir);
  conferirAoVoltarAAba(conferir);
  return computed(() => (falta() ?? 1) <= 0);
}

function esperar(falta: Signal<number | null>, conferir: () => void): void {
  effect((aoLimpar) => {
    const ms = falta();
    if (ms === null || ms <= 0) return;
    const espera = setTimeout(conferir, Math.min(ms, MAIOR_ESPERA_MS));
    aoLimpar(() => clearTimeout(espera));
  });
}

/** A aba em segundo plano, ou o computador suspenso, atrasa a espera. */
function conferirAoVoltarAAba(conferir: () => void): void {
  const documento = inject(DOCUMENT);
  documento.addEventListener('visibilitychange', conferir);
  inject(DestroyRef).onDestroy(() => documento.removeEventListener('visibilitychange', conferir));
}
