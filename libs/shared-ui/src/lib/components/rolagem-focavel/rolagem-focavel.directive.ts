import {
  afterNextRender,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';

/**
 * Deixa a caixa que rola alcançável pelo teclado, e só enquanto ela rola (WCAG 2.1.1): sem
 * foco, quem não usa mouse não tem como ver o que ficou fora da caixa. Parada de tabulação
 * numa caixa que cabe inteira seria um passo a mais sem ação nenhuma. Se a caixa deixa de rolar
 * com o foco nela, a parada permanece até o foco sair.
 *
 * A região leva o nome do texto indicado, que diz o que há dentro dela. A medida é refeita
 * quando a caixa ou o conteúdo dela mudam de tamanho, e a cada redimensionamento da janela.
 *
 * ```html
 * <p id="legenda">…</p>
 * <div class="table-responsive" uiRolagemFocavel="legenda"><table>…</table></div>
 * ```
 */
@Directive({
  selector: '[uiRolagemFocavel]',
  standalone: true,
  host: {
    '[attr.tabindex]': 'rola() || focado() ? 0 : null',
    '(focus)': 'aoFocar()',
    '(blur)': 'aoDesfocar()',
    '[attr.role]': "rola() ? 'region' : null",
    '[attr.aria-labelledby]': 'rola() ? uiRolagemFocavel() : null',
  },
})
export class RolagemFocavelDirective {
  /** `id` do texto que nomeia a região. */
  readonly uiRolagemFocavel = input.required<string>();

  protected readonly rola = signal(false);
  protected readonly focado = signal(false);

  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      this.medir();
      this.remedirAoRedimensionarJanela();
      this.observarConteudo();
    });
  }

  private remedirAoRedimensionarJanela(): void {
    const remedir = (): void => this.medir();
    window.addEventListener('resize', remedir);
    this.destroyRef.onDestroy(() => window.removeEventListener('resize', remedir));
  }

  protected aoFocar(): void {
    this.focado.set(true);
  }

  protected aoDesfocar(): void {
    this.focado.set(false);
    this.medir();
  }

  private observarConteudo(): void {
    const tamanho =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.medir());
    const mudanca = new MutationObserver(() => {
      tamanho?.disconnect();
      this.observarDimensoes(tamanho);
    });
    mudanca.observe(this.elemento, { childList: true, subtree: true, characterData: true });
    this.observarDimensoes(tamanho);
    this.destroyRef.onDestroy(() => {
      mudanca.disconnect();
      tamanho?.disconnect();
    });
  }

  private observarDimensoes(observador: ResizeObserver | null): void {
    observador?.observe(this.elemento);
    this.elemento.querySelectorAll('*').forEach((filho) => observador?.observe(filho));
    this.medir();
  }

  private medir(): void {
    const { scrollWidth, clientWidth, scrollHeight, clientHeight } = this.elemento;
    this.rola.set(scrollWidth > clientWidth || scrollHeight > clientHeight);
  }
}
