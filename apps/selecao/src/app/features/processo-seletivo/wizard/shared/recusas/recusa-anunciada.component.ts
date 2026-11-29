import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * A recusa do servidor a um campo, em texto, junto dele. O elemento fica na tela mesmo sem
 * recusa, para a região viva já estar montada quando o texto entrar e o leitor de tela o anunciar
 * (WCAG 4.1.3), como a Fórmula faz com `sel-recusas-do-controle`. Quem usa dá um `id` ao elemento
 * e o liga ao campo por `aria-describedby`.
 */
@Component({
  selector: 'sel-recusa-anunciada',
  template: `@if (texto(); as recusa) {
    <p class="field__error">{{ recusa }}</p>
  }`,
  host: { 'aria-live': 'polite', 'aria-atomic': 'true' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: block; }',
})
export class RecusaAnunciadaComponent {
  readonly texto = input<string | null>(null);
}
