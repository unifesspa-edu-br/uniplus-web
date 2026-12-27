import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AlertComponent, ValorEmConsultaComponent } from '@uniplus/shared-ui/components';

import type { EscritoNoRascunho } from './escrito-no-rascunho.component';

/** O que passou a estar gravado enquanto a pessoa escrevia, antes que ela o substitua. */
@Component({
  selector: 'sel-gravado-depois',
  standalone: true,
  imports: [AlertComponent, ValorEmConsultaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-alert
      variant="warning"
      heading="O que está gravado mudou depois que você começou a escrever"
    >
      {{
        gravado()
          ? 'Se você gravar, o que escreveu substitui o que aparece a seguir.'
          : 'O que estava gravado foi retirado. Se você gravar, o que escreveu passa a valer.'
      }}
    </ui-alert>
    @if (gravado(); as atual) {
      <ui-valor-em-consulta rotulo="Motivo (gravado)" [valor]="atual.motivo" />
      <ui-valor-em-consulta [rotulo]="rotuloDoTexto() + ' (gravado)'" [valor]="atual.texto" />
    }
  `,
  host: { class: 'form-grid form-grid--1col' },
})
export class GravadoDepoisComponent {
  readonly rotuloDoTexto = input.required<string>();
  readonly gravado = input.required<EscritoNoRascunho | null>();
}
