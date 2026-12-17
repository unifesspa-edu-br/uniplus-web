import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  untracked,
} from '@angular/core';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  ComposicaoDasBancasApi,
  type DesignacaoDaComposicaoDto,
  type LocalDaBanca,
} from '@uniplus/shared-data/selecao';
import { DialogComponent, SpinnerComponent } from '@uniplus/shared-ui/components';

import { EnvioDoComando } from './envio-do-comando';
import { levarOFocoARecusa } from './foco-da-recusa';
import { RecusaNoDialogoComponent } from './recusa-no-dialogo.component';
import { recusaVista } from './recusas-da-composicao';

let semente = 0;

/**
 * Revoga a designação de quem já foi confirmado na composição. A revogação vale na hora, sem
 * aprovação, e não se desfaz: para a pessoa voltar, é preciso incluí-la e confirmar de novo. O
 * diálogo está aberto enquanto houver uma designação escolhida.
 */
@Component({
  selector: 'sel-revogar-designacao-dialog',
  standalone: true,
  imports: [DialogComponent, RecusaNoDialogoComponent, SpinnerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog
      [visible]="designacao() !== null"
      (visibleChange)="fechar($event)"
      heading="Revogar a designação"
      [dismissible]="!envio.enviando()"
    >
      <div [id]="idDoCorpo">
        <sel-recusa-no-dialogo [recusa]="recusa()" />
        <p>
          Revogar a designação de <strong>{{ nome() }}</strong
          >? A revogação vale na hora, sem aprovação, e não pode ser desfeita. O acesso da pessoa à
          banca termina no próximo acesso dela ao sistema. Para ela voltar, é preciso incluí-la de
          novo e confirmar a composição.
        </p>
      </div>
      <p role="status" class="sr-only">{{ envio.enviando() ? 'Revogando a designação…' : '' }}</p>
      <ng-container uiDialogFooter>
        <button
          type="button"
          class="btn btn--tertiary btn--rect"
          [disabled]="envio.enviando()"
          (click)="designacao.set(null)"
        >
          Cancelar
        </button>
        <button
          type="button"
          class="btn btn--danger"
          [attr.aria-disabled]="envio.enviando() ? 'true' : null"
          [attr.aria-busy]="envio.enviando() ? 'true' : null"
          (click)="revogar()"
        >
          @if (envio.enviando()) {
            <ui-spinner spinnerSize="sm" />
          }
          Revogar designação
        </button>
      </ng-container>
    </ui-dialog>
  `,
})
export class RevogarDesignacaoDialogComponent {
  readonly local = input.required<LocalDaBanca>();
  /** A designação a revogar; `null` com o diálogo fechado. */
  readonly designacao = model<DesignacaoDaComposicaoDto | null>(null);
  /** A composição pode ter mudado: quem a mostra deve lê-la de novo. */
  readonly atualizar = output<void>();

  private readonly api = inject(ComposicaoDasBancasApi);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);

  protected readonly envio = new EnvioDoComando();
  protected readonly idDoCorpo = `sel-revogar-designacao-${++semente}`;
  protected readonly recusa = computed(() => recusaVista(this.envio.recusa(), {}));
  protected readonly nome = computed(() => this.designacao()?.nome ?? 'pessoa sem nome informado');

  constructor() {
    effect(() => {
      if (this.designacao() !== null) untracked(() => this.envio.recomecar());
    });
  }

  protected fechar(aberto: boolean): void {
    if (!aberto) this.designacao.set(null);
  }

  protected async revogar(): Promise<void> {
    const alvo = this.designacao();
    if (alvo === null || this.envio.enviando()) return;
    const aceito = await this.envio.enviar(null, (contexto) =>
      this.api.revogarDesignacao(this.local(), alvo.designacaoId, contexto),
    );
    this.atualizar.emit();
    if (aceito) this.concluir();
    else afterNextRender(() => levarOFocoARecusa(this.idDoCorpo), { injector: this.injector });
  }

  private concluir(): void {
    this.notificacoes.success('Designação revogada');
    this.designacao.set(null);
  }
}
