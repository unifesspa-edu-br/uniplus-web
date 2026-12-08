import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'ui-link-detalhes-do-erro',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<a [href]="pagina()" target="_blank" rel="noopener noreferrer"
    >Detalhes do erro<span class="sr-only">, abre em nova aba</span></a
  >`,
})
export class LinkDetalhesDoErroComponent {
  readonly pagina = input.required<string>();
}
