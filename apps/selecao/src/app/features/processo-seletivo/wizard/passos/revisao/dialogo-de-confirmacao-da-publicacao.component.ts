import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DialogComponent } from '@uniplus/shared-ui/components';
import { MotivoDaIndisponibilidadeComponent } from '../../shared/motivo-da-indisponibilidade/motivo-da-indisponibilidade.component';
import { TEXTO_DA_ACAO_EM_ANDAMENTO } from '../../shared/motivo-da-indisponibilidade/texto-da-acao-em-andamento';
import type { ConfirmacaoDeGravacao } from '../../passo-do-wizard';

export const ID_DO_MOTIVO_DO_DIALOGO = 'motivo-da-confirmacao-da-publicacao';

@Component({
  selector: 'sel-dialogo-de-confirmacao-da-publicacao',
  imports: [DialogComponent, MotivoDaIndisponibilidadeComponent],
  templateUrl: './dialogo-de-confirmacao-da-publicacao.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogoDeConfirmacaoDaPublicacaoComponent {
  readonly confirmacao = input<ConfirmacaoDeGravacao | null>(null);
  readonly salvando = input(false);
  readonly restaurarFoco = input(true);
  readonly cancelar = output<void>();
  readonly confirmar = output<void>();
  protected readonly idDoMotivo = ID_DO_MOTIVO_DO_DIALOGO;
  protected readonly textoDaAcaoEmAndamento = TEXTO_DA_ACAO_EM_ANDAMENTO;
  /** O motivo só aparece e é apontado com o diálogo aberto durante a gravação. */
  protected readonly gravandoComODialogoAberto = computed(
    () => this.confirmacao() !== null && this.salvando(),
  );

  protected voltar(): void {
    if (this.salvando()) {
      return;
    }
    this.cancelar.emit();
  }
}
