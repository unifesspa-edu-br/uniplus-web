import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DialogComponent } from '@uniplus/shared-ui/components';
import type { ConfirmacaoDeGravacao } from '../../passo-do-wizard';

@Component({
  selector: 'sel-dialogo-de-confirmacao-da-publicacao',
  imports: [DialogComponent],
  templateUrl: './dialogo-de-confirmacao-da-publicacao.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogoDeConfirmacaoDaPublicacaoComponent {
  readonly confirmacao = input<ConfirmacaoDeGravacao | null>(null);
  readonly salvando = input(false);
  readonly restaurarFoco = input(true);
  readonly cancelar = output<void>();
  readonly confirmar = output<void>();
}
