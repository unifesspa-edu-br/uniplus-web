import {
  afterNextRender,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';

const CONTROLES_DE_ONDE_AS_SETAS_ROLAM_A_CAIXA = 'button, a[href], summary, input[type="checkbox"]';

/**
 * Oferece uma parada de tabulação nomeada quando a caixa rola e não contém controle
 * alcançável por Tab a partir do qual as setas possam rolá-la. Se a parada deixar de
 * ser necessária enquanto a caixa está focada, ela permanece até o foco sair.
 */
@Directive({
  selector: '[uiRolagemFocavel]',
  standalone: true,
  host: {
    '[attr.tabindex]': 'precisaDeParada() || focado() ? 0 : null',
    '(focus)': 'aoFocar()',
    '(blur)': 'aoDesfocar()',
    '[attr.role]': "precisaDeParada() ? 'region' : null",
    '[attr.aria-labelledby]': 'precisaDeParada() ? uiRolagemFocavel() : null',
  },
})
export class RolagemFocavelDirective {
  /** `id` do texto que nomeia a região. */
  readonly uiRolagemFocavel = input.required<string>();

  protected readonly precisaDeParada = signal(false);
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
    this.observarAlteracoes(mudanca);
    this.observarDimensoes(tamanho);
    this.destroyRef.onDestroy(() => {
      mudanca.disconnect();
      tamanho?.disconnect();
    });
  }

  private observarAlteracoes(mudanca: MutationObserver): void {
    mudanca.observe(this.elemento, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['disabled', 'hidden', 'inert', 'tabindex', 'href'],
    });
  }

  private observarDimensoes(observador: ResizeObserver | null): void {
    observador?.observe(this.elemento);
    this.elemento.querySelectorAll('*').forEach((filho) => observador?.observe(filho));
    this.medir();
  }

  private medir(): void {
    const { scrollWidth, clientWidth, scrollHeight, clientHeight } = this.elemento;
    const ultrapassa = scrollWidth > clientWidth || scrollHeight > clientHeight;
    this.precisaDeParada.set(ultrapassa && !this.temControleQueDispensaAParada());
  }

  private temControleQueDispensaAParada(): boolean {
    return Array.from(
      this.elemento.querySelectorAll<HTMLElement>(CONTROLES_DE_ONDE_AS_SETAS_ROLAM_A_CAIXA),
    ).some(
      (controle) =>
        !controle.matches(':disabled, [tabindex="-1"]') &&
        controle.closest('[hidden], [inert]') === null &&
        (controle.checkVisibility?.({ visibilityProperty: true }) ?? true),
    );
  }
}
