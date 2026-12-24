import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RecusaDoCampoComponent, type RecusaDoCampo } from '@uniplus/shared-ui/components';

/** O erro de um campo: as recusas da API, com código e página, ou a mensagem da própria tela. */
@Component({
  selector: 'cfg-erro-do-campo',
  imports: [RecusaDoCampoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (recusas().length > 0) {
      <ui-recusa-do-campo [id]="idDoErro()" [recusas]="recusas()" />
    } @else if (mensagem()) {
      <span class="field__error" [id]="idDoErro()">{{ mensagem() }}</span>
    }
  `,
})
export class ErroDoCampoComponent {
  readonly idDoErro = input.required<string>();
  readonly recusas = input.required<readonly RecusaDoCampo[]>();
  readonly mensagem = input.required<string | null>();
}
