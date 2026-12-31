import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  AlertComponent,
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { TituloDoAvisoPipe } from '@uniplus/shared-ui/pipes';

let proximoId = 0;

/**
 * Confirmação de que recusar, ou encerrar a revisão das concessões, revoga o acesso. O botão só segue adiante com
 * a caixa marcada; quem hospeda faz a chamada e informa `erro` e `enviando`.
 */
@Component({
  selector: 'cfg-exclusao-dialog',
  standalone: true,
  imports: [
    TituloDoAvisoPipe,
    AlertComponent,
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../../../shared/sobreposicao/sobreposicao.css',
  template: `
    <ui-dialog
      #dialogo
      [(visible)]="visible"
      [heading]="heading()"
      [operacaoEmCurso]="enviando() ? 'Aguarde o envio da decisão terminar.' : null"
    >
      @if (erro()) {
        <ui-alert
          variant="danger"
          [heading]="erro() | tituloDoAviso: 'Não foi possível concluir'"
          >{{ erro() }}</ui-alert
        >
      }
      <ui-alert variant="warning" heading="O acesso será revogado" [dynamic]="false">
        <ng-content />
      </ui-alert>
      <label class="checkbox" [class.is-error]="tentou() && !marcada()">
        <input
          type="checkbox"
          #caixa
          [id]="idDaConfirmacao"
          [checked]="marcada()"
          [disabled]="enviando()"
          [attr.aria-invalid]="tentou() && !marcada() ? 'true' : null"
          [attr.aria-describedby]="tentou() && !marcada() ? idDoErro : null"
          (change)="marcada.set(!marcada())"
        />
        <span class="checkbox__box" aria-hidden="true"></span>
        <span>{{ confirmacao() }}</span>
      </label>
      @if (tentou() && !marcada()) {
        <span class="field__error" [id]="idDoErro">Marque a caixa para confirmar.</span>
      }
      <ng-container uiDialogFooter>
        <button
          type="button"
          class="btn btn--tertiary btn--rect"
          [uiIndisponivelPeloMotivo]="enviando() ? dialogo.idDaOperacao : null"
          (click)="cancelar()"
        >
          Cancelar
        </button>
        <button
          type="button"
          class="btn btn--danger"
          [attr.aria-busy]="enviando() ? 'true' : null"
          [uiIndisponivelPeloMotivo]="enviando() ? dialogo.idDaOperacao : null"
          (click)="confirmar($event)"
        >
          @if (enviando()) {
            <ui-spinner spinnerSize="sm" />
          }
          {{ confirmLabel() }}
        </button>
      </ng-container>
    </ui-dialog>
  `,
})
export class ExclusaoDialogComponent {
  readonly visible = model(false);
  readonly heading = input.required<string>();
  readonly confirmLabel = input.required<string>();
  /** A frase da caixa de confirmação, na primeira pessoa. */
  readonly confirmacao = input.required<string>();
  readonly erro = input<string | null>(null);
  readonly enviando = input(false);
  readonly confirmado = output<void>();

  private readonly caixa = viewChild<ElementRef<HTMLInputElement>>('caixa');
  /** Único por instância: os diálogos da tela ficam todos no DOM, abertos ou não. */
  protected readonly idDaConfirmacao = `cfg-exclusao-confirmacao-${proximoId++}`;
  protected readonly idDoErro = `${this.idDaConfirmacao}-erro`;
  protected readonly marcada = signal(false);
  protected readonly tentou = signal(false);
  private readonly injector = inject(Injector);

  constructor() {
    effect(() => {
      if (!this.visible()) return;
      untracked(() => {
        this.marcada.set(false);
        this.tentou.set(false);
      });
    });
  }

  protected cancelar(): void {
    if (!this.enviando()) this.visible.set(false);
  }

  protected confirmar(evento: Event): void {
    if (this.enviando()) {
      evento.preventDefault();
      return;
    }
    if (this.marcada()) {
      this.confirmado.emit();
      return;
    }
    this.tentou.set(true);
    afterNextRender(() => this.caixa()?.nativeElement.focus(), {
      injector: this.injector,
    });
  }
}
