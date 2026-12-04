import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TipoDeDestaque } from '../leitura/destaques';

@Component({
  selector: 'ui-icone-do-destaque',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg
    viewBox="0 0 24 24"
    width="1em"
    height="1em"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    @switch (tipo()) {
      @case ('informacao') {
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5 M12 8h.01" />
      }
      @case ('erro') {
        <circle cx="12" cy="12" r="9" />
        <path d="m9 9 6 6 m0-6-6 6" />
      }
      @case ('atencao') {
        <path d="M12 3 2 21h20L12 3z M12 9v5 M12 17h.01" />
      }
      @case ('sucesso') {
        <circle cx="12" cy="12" r="9" />
        <path d="m8 12 3 3 5-6" />
      }
    }
  </svg>`,
})
export class IconeDoDestaqueComponent {
  readonly tipo = input.required<TipoDeDestaque>();
}
