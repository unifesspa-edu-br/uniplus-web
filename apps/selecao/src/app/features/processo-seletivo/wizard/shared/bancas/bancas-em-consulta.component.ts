import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ValorEmConsultaComponent } from '@uniplus/shared-ui/components';

import type { BancaLida } from './banca-lida';

/** As bancas de uma fase ou etapa do processo que só se lê, uma por item da lista. */
@Component({
  selector: 'sel-bancas-em-consulta',
  imports: [ValorEmConsultaComponent],
  template: `
    @if (bancas().length === 0) {
      <ui-valor-em-consulta [rotuladoPor]="rotuladoPor()" [seVazio]="seVazio()" [valor]="[]" />
    } @else {
      <ul class="u-list" [attr.aria-labelledby]="rotuladoPor()">
        @for (banca of bancas(); track $index) {
          <li>
            <div>{{ banca.descricao }}</div>
            @if (banca.sessao !== null) {
              <ui-valor-em-consulta rotulo="Forma da sessão" [valor]="banca.sessao" />
            }
            @if (banca.limiteDeCadastrosPorAvaliador !== null) {
              <ui-valor-em-consulta
                rotulo="Limite de cadastros por avaliador"
                [valor]="banca.limiteDeCadastrosPorAvaliador"
              />
            }
            @if (banca.itensDeConferencia.length > 0) {
              <ui-valor-em-consulta
                rotulo="Itens de conferência"
                [valor]="banca.itensDeConferencia"
                ordenada
              />
            }
          </li>
        }
      </ul>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: block;
      min-width: 0;
      overflow-wrap: anywhere;
    }
  `,
})
export class BancasEmConsultaComponent {
  readonly bancas = input.required<readonly BancaLida[]>();
  /** Id do título que já está na tela e rotula a lista. */
  readonly rotuladoPor = input.required<string>();
  /** O que se lê quando não há banca. */
  readonly seVazio = input.required<string>();
}
