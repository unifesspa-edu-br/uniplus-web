import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { ImpedimentoDoResultado } from '@uniplus/shared-data/selecao';

/** O que a API aponta como impedimento para publicar, na ordem em que ela manda resolver. */
@Component({
  selector: 'sel-o-que-impede-publicar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 class="u-h4">O que impede publicar</h2>
    @if (impedimentos().length === 0) {
      <p>A conferência não encontrou impedimento.</p>
    } @else {
      <ul class="u-list">
        @for (impedimento of impedimentos(); track $index) {
          <li>{{ impedimento.mensagem }}</li>
        }
      </ul>
    }
  `,
  styleUrl: './secao-da-conferencia.css',
})
export class OQueImpedePublicarComponent {
  readonly impedimentos = input.required<readonly ImpedimentoDoResultado[]>();
}
