import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { RegraDoEdital } from './descricao-das-regras';

/** As regras do edital de uma análise, só para leitura. */
@Component({
  selector: 'sel-regras-do-edital',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="field__hint">Estas regras vêm do edital e não mudam por banca.</p>
    <dl>
      @for (regra of regras(); track regra.termo) {
        <dt>{{ regra.termo }}</dt>
        <dd>
          {{ regra.texto }}
          @if (regra.itens; as itens) {
            <ul class="u-list">
              @for (item of itens; track item) {
                <li>{{ item }}</li>
              }
            </ul>
          }
        </dd>
      }
    </dl>
  `,
})
export class RegrasDoEditalComponent {
  readonly regras = input.required<readonly RegraDoEdital[]>();
}
