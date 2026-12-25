import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { RegraDoEdital } from './descricao-das-regras';
import { TEXTO_DAS_REGRAS } from './textos-do-cadastro';

/** As regras do edital de uma análise, só para leitura. */
@Component({
  selector: 'sel-regras-do-edital',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="field__hint">{{ textoDasRegras }}</p>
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
  protected readonly textoDasRegras = TEXTO_DAS_REGRAS;
}
