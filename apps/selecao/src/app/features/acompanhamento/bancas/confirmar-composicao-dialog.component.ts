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
  signal,
  untracked,
} from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { ComposicaoDasBancasApi, type LocalDaBanca } from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  SpinnerComponent,
  TextInputComponent,
} from '@uniplus/shared-ui/components';

import { levarOFocoARecusa } from '../../../envio-de-comando/foco-da-recusa';
import { EnviosDasBancas } from './envios-das-bancas';
import { pedidoDeConfirmacao } from './pedidos-da-composicao';
import { RecusaNoDialogoComponent } from '../../../envio-de-comando/recusa-no-dialogo.component';
import {
  TEXTO_DA_RESPOSTA_INCERTA,
  TEXTO_DO_ENVIO_SEM_RESPOSTA,
  erroDoCampo,
  recusaVista,
} from './recusas-da-composicao';
import { LIMITE_DA_PORTARIA, textoDoLimite } from './situacao-da-composicao';

const CAMPO_DA_RECUSA: Readonly<Record<string, string>> = { portaria_invalida: 'portaria' };

let semente = 0;

/**
 * Confirma a composição: todas as pessoas em montagem passam a valer pela portaria informada. Quem
 * está em montagem não pode ser retirado depois da confirmação; só revogado.
 */
@Component({
  selector: 'sel-confirmar-composicao-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    DialogComponent,
    RecusaNoDialogoComponent,
    SpinnerComponent,
    TextInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog
      [(visible)]="aberto"
      heading="Confirmar a composição da banca"
      [dismissible]="!envio().enviando()"
    >
      <div [id]="idDoCorpo">
        <sel-recusa-no-dialogo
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
        <fieldset
          [disabled]="envio().enviando() || envio().incerta()"
          style="border: 0; margin: 0; padding: 0; min-width: 0"
          [attr.aria-describedby]="
            envio().enviando()
              ? idDoCorpo + '-andamento'
              : envio().incerta()
                ? idDoCorpo + '-sem-resposta'
                : null
          "
        >
          <legend class="sr-only">Dados da confirmação da composição da banca</legend>
          <ui-text-input
            fieldLabel="Número da portaria"
            [hint]="dicaDaPortaria"
            [isRequired]="true"
            [formControl]="portaria"
            [invalid]="erroDaPortaria() !== ''"
            [errorMessage]="erroDaPortaria()"
          />
        </fieldset>
      </div>
      <p role="status" class="sr-only" [id]="idDoCorpo + '-andamento'">
        {{ envio().enviando() ? 'Confirmando a composição…' : '' }}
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
          class="btn btn--primary"
          [attr.aria-disabled]="envio().enviando() ? 'true' : null"
          [attr.aria-busy]="envio().enviando() ? 'true' : null"
          [attr.aria-describedby]="envio().enviando() ? idDoCorpo + '-andamento' : null"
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
  protected readonly dicaDaPortaria = `Como consta na portaria. ${textoDoLimite(LIMITE_DA_PORTARIA)}`;
  protected readonly conferido = signal(false);
  protected readonly recusa = computed(() => recusaVista(this.envio().recusa(), CAMPO_DA_RECUSA));
  protected readonly portaria = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(LIMITE_DA_PORTARIA)],
  });
  protected readonly quantidade = computed(
    () => this.pedidoIncerto().pendente()?.emMontagem ?? this.emMontagem(),
  );
  protected readonly resumo = computed(() =>
    this.quantidade() === 1
      ? 'A pessoa em montagem passa a valer com esta portaria.'
      : `As ${this.quantidade()} pessoas em montagem passam a valer com esta portaria.`,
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

  protected erroDaPortaria(): string {
    const local = this.conferido() && this.portaria.invalid ? this.erroLocal() : '';
    return erroDoCampo(this.recusa(), 'portaria', local);
  }

  protected async confirmar(): Promise<void> {
    if (this.envio().enviando()) return;
    this.conferido.set(true);
    if (!this.pedidoIncerto().retido() && this.portaria.invalid) {
      levarOFocoARecusa(this.injector, this.idDoCorpo);
      return;
    }
    await this.enviar();
  }

  private async enviar(): Promise<void> {
    const incerto = this.pedidoIncerto();
    const retido = incerto.retido();
    const pedido = retido?.pedido ?? pedidoDeConfirmacao(this.portaria.value);
    const local = this.local();
    const aceito = await incerto.enviar(
      { pedido, emMontagem: retido?.emMontagem ?? this.emMontagem() },
      pedido,
      (contexto) => this.api.confirmarComposicao(local, pedido, contexto),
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
      (retido) => this.portaria.setValue(retido.pedido.numeroDaPortaria ?? ''),
      () => this.limpar(),
    );
  }

  private limpar(): void {
    this.portaria.reset();
    this.conferido.set(false);
  }

  private erroLocal(): string {
    return this.portaria.hasError('maxlength')
      ? textoDoLimite(LIMITE_DA_PORTARIA)
      : 'Informe o número da portaria.';
  }
}
