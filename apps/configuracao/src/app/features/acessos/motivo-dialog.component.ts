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
  untracked,
  viewChild,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
  AlertComponent,
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';
import { TituloDoAvisoPipe } from '@uniplus/shared-ui/pipes';
import { mensagemDeErroDoControle } from '../../shared/formulario';

let proximoSufixo = 0;

/** Limite do motivo na API, para a recusa de pedido e a revogação de concessão. */
export const LIMITE_DO_MOTIVO = 500;

/**
 * Diálogo que pede o motivo de um ato que fica na trilha (recusar um pedido, revogar uma
 * concessão). Quem o hospeda faz a chamada e informa `erro` e `enviando`.
 */
@Component({
  selector: 'cfg-motivo-dialog',
  standalone: true,
  imports: [
    TituloDoAvisoPipe,
    ReactiveFormsModule,
    AlertComponent,
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../../shared/sobreposicao/sobreposicao.css',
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
      <fieldset
        role="none"
        [disabled]="enviando()"
        style="border: 0; margin: 0; padding: 0; min-width: 0"
      >
        <label class="field" [class.is-error]="comErro()">
          <span class="field__label is-required">Motivo</span>
          <textarea
            #campo
            aria-required="true"
            class="textarea"
            [formControl]="motivo()"
            [attr.maxlength]="limite"
            [attr.aria-invalid]="comErro() ? 'true' : null"
            [attr.aria-describedby]="descritoPor()"
          ></textarea>
          <span [id]="idDaAjuda" class="field__hint">{{ ajuda() }}</span>
          @if (comErro()) {
            <span class="field__error" role="alert" [id]="idDoErro">{{
              mensagem(motivo()) || 'Informe o motivo, em até ' + limite + ' caracteres.'
            }}</span>
          }
        </label>
      </fieldset>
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
          class="btn"
          [class.btn--danger]="confirmVariant() === 'danger'"
          [class.btn--primary]="confirmVariant() === 'primary'"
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
export class MotivoDialogComponent {
  readonly visible = model(false);
  readonly heading = input.required<string>();
  readonly confirmLabel = input.required<string>();
  readonly confirmVariant = input<'danger' | 'primary'>('danger');
  readonly ajuda = input('O motivo fica registrado na trilha.');
  readonly erro = input<string | null>(null);
  readonly enviando = input(false);
  readonly confirmado = output<void>();
  readonly motivo = input.required<FormControl<string>>();
  readonly tentou = input(false);
  /** Cresce a cada vez que o hospedeiro pede o foco no campo deste diálogo. */
  readonly pedidoDeFoco = input(0);

  protected readonly limite = LIMITE_DO_MOTIVO;
  /** Únicos por instância: a página pode ter mais de um diálogo de motivo no DOM. */
  private readonly sufixo = proximoSufixo++;
  protected readonly idDaAjuda = `cfg-motivo-ajuda-${this.sufixo}`;
  protected readonly idDoErro = `cfg-motivo-erro-${this.sufixo}`;

  protected readonly mensagem = mensagemDeErroDoControle;

  private readonly campo = viewChild<ElementRef<HTMLTextAreaElement>>('campo');
  private readonly injector = inject(Injector);

  constructor() {
    effect(() => {
      if (this.pedidoDeFoco() === 0) return;
      untracked(() =>
        afterNextRender(() => this.campo()?.nativeElement.focus(), { injector: this.injector }),
      );
    });
  }

  protected comErro(): boolean {
    return this.tentou() && this.motivo().invalid;
  }

  protected descritoPor(): string | null {
    return idsDeDescricao(this.idDaAjuda, this.comErro() ? this.idDoErro : null);
  }

  protected cancelar(): void {
    if (!this.enviando()) this.visible.set(false);
  }

  protected confirmar(evento: Event): void {
    if (this.enviando()) {
      evento.preventDefault();
      return;
    }
    this.confirmado.emit();
  }
}
