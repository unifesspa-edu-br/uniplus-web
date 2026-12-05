import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';

import {
  ESPERA_DA_REGIAO_MS,
  PERMANENCIA_DO_TEXTO_MS,
} from '../anuncio-na-regiao-viva/tempos-do-anuncio';

function anunciarDepoisDeUmInstante(texto: string, atualizar: (texto: string) => void): () => void {
  atualizar('');
  let limpeza: ReturnType<typeof setTimeout> | undefined;
  const espera = setTimeout(() => {
    atualizar(texto);
    limpeza = setTimeout(() => atualizar(''), PERMANENCIA_DO_TEXTO_MS);
  }, ESPERA_DA_REGIAO_MS);
  return () => {
    clearTimeout(espera);
    clearTimeout(limpeza);
  };
}

@Component({
  selector: 'ui-empty-state',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="empty-state" [class.empty-state--error]="variant() === 'error'">
      @if (showIcon()) {
        <div class="empty-state__icon" aria-hidden="true">
          {{ variant() === 'error' ? '!' : 'i' }}
        </div>
      }
      @if (level() === 2) {
        <h2 class="empty-state__title">{{ heading() }}</h2>
      } @else {
        <h3 class="empty-state__title">{{ heading() }}</h3>
      }
      @if (description()) {
        <p class="empty-state__desc">{{ description() }}</p>
      }
      <ng-content />
      <div class="sr-only" role="status" aria-live="polite" aria-atomic="true">{{ anuncio() }}</div>
    </div>
  `,
})
export class EmptyStateComponent {
  readonly heading = input.required<string>();
  readonly description = input<string>('');
  readonly variant = input<'default' | 'error'>('default');
  readonly showIcon = input<boolean>(true);
  readonly level = input<2 | 3>(2);

  protected readonly anuncio = signal('');
  private readonly textoDoAnuncio = computed(() =>
    [this.heading(), this.description()].filter(Boolean).join('. '),
  );

  constructor() {
    const efeito = effect(
      (aoLimpar) => {
        const texto = this.textoDoAnuncio();
        aoLimpar(anunciarDepoisDeUmInstante(texto, (valor) => this.anuncio.set(valor)));
      },
      { manualCleanup: true },
    );
    inject(DestroyRef).onDestroy(() => efeito.destroy());
  }
}
