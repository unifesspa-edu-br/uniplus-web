import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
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

import { PedidoIncerto } from '../../../envio-de-comando/pedido-incerto';
import { EnviosDasBancas } from './envios-das-bancas';
import { identificacaoDaRevogacao } from './pedidos-incertos-da-composicao';
import { levarOFocoARecusa } from '../../../envio-de-comando/foco-da-recusa';
import { RecusaNoDialogoComponent } from '../../../envio-de-comando/recusa-no-dialogo.component';
import { TEXTO_DA_RESPOSTA_INCERTA, recusaVista } from './recusas-da-composicao';
import { PESSOA_SEM_NOME } from './situacao-da-composicao';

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
      [dismissible]="!envio().enviando()"
    >
      <div [id]="idDoCorpo">
        <sel-recusa-no-dialogo
          [recusa]="recusa()"
          [textoIncerto]="textoIncerto"
          [complemento]="pedidoIncerto().aviso()"
        />
        <p>
          Revogar a designação de <strong>{{ nome() }}</strong
          >? A revogação vale na hora, sem aprovação, e não pode ser desfeita. O acesso da pessoa à
          banca termina no próximo acesso dela ao sistema. Para ela voltar, é preciso incluí-la de
          novo e confirmar a composição.
        </p>
      </div>
      <p role="status" class="sr-only" [id]="idDoCorpo + '-andamento'">
        {{ envio().enviando() ? 'Revogando a designação…' : '' }}
      </p>
      <ng-container uiDialogFooter>
        <button
          type="button"
          class="btn btn--tertiary btn--rect"
          [attr.aria-disabled]="envio().enviando() ? 'true' : null"
          [attr.aria-describedby]="envio().enviando() ? idDoCorpo + '-andamento' : null"
          (click)="cancelar()"
        >
          Cancelar
        </button>
        <button
          type="button"
          class="btn btn--danger"
          [attr.aria-disabled]="envio().enviando() ? 'true' : null"
          [attr.aria-busy]="envio().enviando() ? 'true' : null"
          [attr.aria-describedby]="envio().enviando() ? idDoCorpo + '-andamento' : null"
          (click)="revogar()"
        >
          @if (envio().enviando()) {
            <ui-spinner spinnerSize="sm" [decorativo]="true" />
          }
          {{ pedidoIncerto().retido() ? 'Repetir envio' : 'Revogar designação' }}
        </button>
      </ng-container>
    </ui-dialog>
  `,
})
export class RevogarDesignacaoDialogComponent {
  protected readonly textoIncerto = TEXTO_DA_RESPOSTA_INCERTA;

  readonly local = input.required<LocalDaBanca>();
  /** A designação a revogar; `null` com o diálogo fechado. */
  readonly designacao = model<DesignacaoDaComposicaoDto | null>(null);
  /** A composição pode ter mudado: quem a mostra deve lê-la de novo. */
  readonly atualizar = output<void>();

  private readonly api = inject(ComposicaoDasBancasApi);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);

  private readonly destroyRef = inject(DestroyRef);
  private readonly envios = inject(EnviosDasBancas);
  private readonly ocioso = new PedidoIncerto(identificacaoDaRevogacao);
  protected readonly pedidoIncerto = computed(() => {
    const alvo = this.designacao();
    return alvo ? this.envios.daBanca(this.local()).revogacao(alvo.designacaoId) : this.ocioso;
  });
  protected readonly envio = computed(() => this.pedidoIncerto().envio);
  protected readonly idDoCorpo = `sel-revogar-designacao-${++semente}`;
  protected readonly recusa = computed(() => recusaVista(this.envio().recusa(), {}));
  protected readonly nome = computed(() => this.designacao()?.nome ?? PESSOA_SEM_NOME);

  constructor() {
    effect(() => this.reabrirPedido());
    effect(() => {
      if (this.designacao() !== null && this.pedidoIncerto().aceitaSemDono())
        untracked(() => this.concluirRetomado());
    });
  }

  private reabrirPedido(): void {
    const alvo = this.designacao();
    const pedido = this.pedidoIncerto();
    if (alvo !== null)
      untracked(() =>
        pedido.reabrir(
          (retido) => this.designacao.set(retido),
          () => this.designacao.set(alvo),
        ),
      );
  }

  protected fechar(aberto: boolean): void {
    if (!aberto) this.designacao.set(null);
  }

  protected cancelar(): void {
    if (!this.envio().enviando()) this.designacao.set(null);
  }

  protected async revogar(): Promise<void> {
    const pedido = this.pedidoIncerto();
    const alvo = pedido.retido() ?? this.designacao();
    if (alvo === null || pedido.envio.enviando()) return;
    const local = this.local();
    const aceito = await pedido.enviar(alvo, null, (contexto) =>
      this.api.revogarDesignacao(local, alvo.designacaoId, contexto),
    );
    if (!this.destroyRef.destroyed && this.pedidoIncerto() === pedido) this.concluirEnvio(aceito);
  }

  private concluirEnvio(aceito: boolean): void {
    this.atualizar.emit();
    if (aceito) this.concluir();
    else levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private concluirRetomado(): void {
    this.atualizar.emit();
    this.concluir();
  }

  private concluir(): void {
    this.notificacoes.success('Designação revogada');
    this.designacao.set(null);
  }
}
