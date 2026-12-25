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
import { ComposicaoDasBancasApi, type LocalDaBanca } from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  SpinnerComponent,
  levarOFocoARecusa,
  RecusaNoDialogoComponent,
} from '@uniplus/shared-ui/components';

import { EnviosDasBancas } from './envios-das-bancas';
import {
  TEXTO_DA_RESPOSTA_INCERTA,
  TEXTO_DO_ENVIO_SEM_RESPOSTA,
  recusaVista,
} from './recusas-da-composicao';

let semente = 0;

/**
 * Confirma a composição: todas as pessoas em montagem passam a valer, cada uma pela portaria em que
 * consta. Depois da confirmação a pessoa não é mais retirada; só revogada.
 */
@Component({
  selector: 'sel-confirmar-composicao-dialog',
  standalone: true,
  imports: [
    IndisponivelPeloMotivoDirective,
    DialogComponent,
    RecusaNoDialogoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog
      #dialogo
      [(visible)]="aberto"
      heading="Confirmar a composição da banca"
      [operacaoEmCurso]="envio().enviando() ? fraseDaOperacao : null"
    >
      <div [id]="idDoCorpo">
        <ui-recusa-no-dialogo
          [recusa]="recusa()"
          [textoIncerto]="textoIncerto"
          [complemento]="pedidoIncerto().aviso()"
        />
        <p class="field__hint">
          {{ resumo() }} Depois de confirmada, a pessoa só sai da composição por revogação.
        </p>
        @if (envio().incerta()) {
          <p class="field__hint" [id]="idDoCorpo + '-sem-resposta'">{{ textoSemResposta }}</p>
        }
      </div>
      <ng-container uiDialogFooter>
        <button
          type="button"
          class="btn btn--tertiary btn--rect"
          [uiIndisponivelPeloMotivo]="envio().enviando() ? dialogo.idDaOperacao : null"
          (click)="cancelar()"
        >
          Cancelar
        </button>
        <button
          type="button"
          class="btn btn--primary"
          [uiIndisponivelPeloMotivo]="envio().enviando() ? dialogo.idDaOperacao : null"
          [attr.aria-busy]="envio().enviando() ? 'true' : null"
          (click)="confirmar()"
        >
          @if (envio().enviando()) {
            <ui-spinner spinnerSize="sm" [decorativo]="true" />
          }
          {{ pedidoIncerto().retido() ? 'Repetir envio' : 'Confirmar composição' }}
        </button>
      </ng-container>
    </ui-dialog>
  `,
})
export class ConfirmarComposicaoDialogComponent {
  protected readonly fraseDaOperacao = 'Aguarde a confirmação da composição terminar.';
  protected readonly textoSemResposta = TEXTO_DO_ENVIO_SEM_RESPOSTA;
  protected readonly textoIncerto = TEXTO_DA_RESPOSTA_INCERTA;

  readonly local = input.required<LocalDaBanca>();
  /** Quantas pessoas estão em montagem e passam a valer com a confirmação. */
  readonly emMontagem = input.required<number>();
  readonly aberto = model(false);
  /** A composição pode ter mudado: quem a mostra deve lê-la de novo. */
  readonly atualizar = output<void>();

  private readonly api = inject(ComposicaoDasBancasApi);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);

  private readonly destroyRef = inject(DestroyRef);
  private readonly envios = inject(EnviosDasBancas);
  protected readonly pedidoIncerto = computed(() => this.envios.daBanca(this.local()).confirmacao);
  protected readonly envio = computed(() => this.pedidoIncerto().envio);
  protected readonly idDoCorpo = `sel-confirmar-composicao-${++semente}`;
  protected readonly recusa = computed(() => recusaVista(this.envio().recusa(), {}));
  protected readonly quantidade = computed(
    () => this.pedidoIncerto().pendente()?.emMontagem ?? this.emMontagem(),
  );
  protected readonly resumo = computed(() =>
    this.quantidade() === 1
      ? 'A pessoa em montagem passa a valer, pela portaria em que consta.'
      : `As ${this.quantidade()} pessoas em montagem passam a valer, cada uma pela portaria em que consta.`,
  );

  constructor() {
    effect(() => {
      if (this.aberto()) {
        this.pedidoIncerto();
        untracked(() => this.iniciar());
      }
    });
    effect(() => {
      if (this.aberto() && this.pedidoIncerto().aceitaSemDono())
        untracked(() => this.concluirRetomado());
    });
  }

  protected cancelar(): void {
    if (!this.envio().enviando()) this.aberto.set(false);
  }

  protected async confirmar(): Promise<void> {
    if (this.envio().enviando()) return;
    await this.enviar();
  }

  private async enviar(): Promise<void> {
    const incerto = this.pedidoIncerto();
    const retido = incerto.retido() ?? { emMontagem: this.emMontagem() };
    const local = this.local();
    const aceito = await incerto.enviar(retido, null, (contexto) =>
      this.api.confirmarComposicao(local, contexto),
    );
    if (!this.destroyRef.destroyed && this.pedidoIncerto() === incerto) this.concluirEnvio(aceito);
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
    this.notificacoes.success('Composição confirmada', 'As pessoas em montagem passaram a valer.');
    this.aberto.set(false);
  }

  private iniciar(): void {
    this.pedidoIncerto().reabrir(
      () => undefined,
      () => undefined,
    );
  }
}
