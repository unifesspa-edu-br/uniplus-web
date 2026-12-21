import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DialogComponent, IndisponivelPeloMotivoDirective } from '@uniplus/shared-ui/components';
import type { ConfirmacaoDeGravacao, OperacaoDaConfirmacao } from '../../passo-do-wizard';

const OPERACOES: Record<OperacaoDaConfirmacao, { frase: string; texto: string }> = {
  gravacao: { frase: 'Aguarde a gravação terminar.', texto: 'Gravando…' },
  publicacao: { frase: 'Aguarde a publicação do processo terminar.', texto: 'Publicando…' },
};

@Component({
  selector: 'sel-dialogo-de-confirmacao-da-publicacao',
  imports: [DialogComponent, IndisponivelPeloMotivoDirective],
  templateUrl: './dialogo-de-confirmacao-da-publicacao.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogoDeConfirmacaoDaPublicacaoComponent {
  readonly confirmacao = input<ConfirmacaoDeGravacao | null>(null);
  readonly salvando = input(false);
  readonly restaurarFoco = input(true);
  readonly cancelar = output<void>();
  readonly confirmar = output<void>();
  protected readonly gravandoComODialogoAberto = computed(
    () => this.confirmacao() !== null && this.salvando(),
  );
  protected readonly operacao = computed(() => this.confirmacao()?.operacao ?? 'gravacao');
  protected readonly fraseDaOperacao = computed(() =>
    this.gravandoComODialogoAberto() ? OPERACOES[this.operacao()].frase : null,
  );
  protected readonly textoDoBotaoEmOperacao = computed(() => OPERACOES[this.operacao()].texto);

  protected aoConfirmar(evento: Event): void {
    if (this.salvando()) {
      evento.preventDefault();
      return;
    }
    (evento.currentTarget as HTMLElement).focus();
    this.confirmar.emit();
  }

  protected voltar(): void {
    if (this.salvando()) {
      return;
    }
    this.cancelar.emit();
  }
}
