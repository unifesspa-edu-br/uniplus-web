import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  input,
  model,
  output,
  viewChild,
} from '@angular/core';
import { FechamentoDeDialogo } from '../fechamento-de-dialogo/fechamento-de-dialogo';
import { RolagemFocavelDirective } from '../rolagem-focavel/rolagem-focavel.directive';

let dialogIdSeed = 0;

@Component({
  selector: 'ui-dialog',
  standalone: true,
  imports: [RolagemFocavelDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      class="uni-dialog"
      [class.uni-dialog--largo]="size() === 'largo'"
      role="dialog"
      aria-modal="true"
      [attr.aria-labelledby]="headingId"
      [attr.aria-describedby]="describedBy()"
      [attr.closedby]="permiteSair() ? null : 'none'"
      (cancel)="close($event)"
      (close)="fechamento.tratarAvisoDeFechamento()"
    >
      <div class="uni-dialog__panel">
        <div class="uni-dialog__header">
          <h3 [id]="headingId" class="uni-dialog__title">{{ heading() }}</h3>
          @if (!saidaSoPeloRodape()) {
            <button
              #closeButton
              type="button"
              class="btn btn--tertiary btn--icon-only btn--rect"
              aria-label="Fechar"
              [attr.aria-disabled]="permiteSair() ? null : 'true'"
              [attr.aria-describedby]="operacaoEmCurso() ? idDaOperacao : null"
              (click)="close()"
            >
              &times;
            </button>
          }
        </div>
        <div class="uni-dialog__body" [uiRolagemFocavel]="headingId">
          <ng-content />
        </div>
        <!-- Sem role para não disputar buscas com o status do conteúdo projetado. -->
        <p
          [class]="classeDaFraseDaOperacao()"
          aria-live="polite"
          aria-atomic="true"
          [id]="idDaOperacao"
          [textContent]="operacaoEmCurso() ?? ''"
        ></p>
        @if (hasFooter()) {
          <div class="uni-dialog__footer">
            <ng-content select="[uiDialogFooter]" />
          </div>
        }
      </div>
    </dialog>
  `,
})
export class DialogComponent {
  readonly visible = model<boolean>(false);
  readonly heading = input<string>('Janela');
  readonly hasFooter = input<boolean>(true);
  /**
   * `id` do texto, dentro do conteúdo projetado, que explica o diálogo. O leitor de tela o lê
   * depois do título, ao abrir. Cabe a quem usa garantir que o `id` seja único na página.
   */
  readonly describedBy = input<string | null>(null);
  /** `largo` alarga o painel para o diálogo que traz uma tabela (até 60 rem em tela larga). */
  readonly size = input<'padrao' | 'largo'>('padrao');

  /**
   * Frase escrita no diálogo, à vista de todos e lida uma vez só pelo leitor de tela.
   * Enquanto não estiver vazia, impede o fechamento pelo botão, por Esc e pelo clique fora.
   *
   * O diálogo não altera o rodapé projetado. Durante a operação, quem usa deve manter
   * o botão principal com aria-busy e usar `uiIndisponivelPeloMotivo` nos botões,
   * passando `dialogo.idDaOperacao` durante a operação, sem disabled nativo.
   * O próprio componente deve recusar os cliques que repetiriam a operação.
   */
  readonly operacaoEmCurso = input<string | null>(null);
  protected readonly classeDaFraseDaOperacao = computed(() =>
    this.operacaoEmCurso() ? 'alert alert--info uni-dialog__operacao' : 'sr-only',
  );
  /**
   * Quando verdadeiro, oculta o botão de fechar e impede Esc e clique fora. Quem usa deve
   * oferecer uma ação de saída no rodapé.
   */
  readonly saidaSoPeloRodape = input<boolean>(false);
  protected readonly permiteSair = computed(
    () => !this.saidaSoPeloRodape() && !this.operacaoEmCurso(),
  );

  /**
   * Se o foco volta, ao fechar, para o elemento que abriu o diálogo. É o certo
   * quando a tela por trás continua a mesma; `false` para quando ela mudou
   * durante a interação, e devolver o foco ao ponto de partida levaria a um
   * lugar que já não descreve o que está em tela. Quem desliga assume dizer
   * para onde o foco vai.
   */
  readonly restoreFocus = input<boolean>(true);
  readonly closed = output<void>();

  private readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  private readonly closeButtonRef = viewChild<ElementRef<HTMLButtonElement>>('closeButton');
  protected readonly fechamento = new FechamentoDeDialogo(this.visible, () =>
    this.concluirFechamento(),
  );
  private lastFocusedElement: HTMLElement | null = null;
  protected readonly headingId = `ui-dialog-heading-${++dialogIdSeed}`;
  /**
   * Identificador da mensagem de andamento; passe `dialogo.idDaOperacao` para
   * `uiIndisponivelPeloMotivo` nos botões do rodapé durante a operação. O próprio
   * componente deve recusar seus cliques durante a operação.
   */
  readonly idDaOperacao = `ui-dialog-operacao-${dialogIdSeed}`;

  constructor() {
    this.acompanharVisibilidade();
  }

  private acompanharVisibilidade(): void {
    effect(() => {
      const dialog = this.dialogRef()?.nativeElement;
      if (!dialog) return;
      if (this.visible()) this.openDialog(dialog);
      else this.fechamento.fechar(dialog);
    });
  }

  protected close(event?: Event): void {
    // `preventDefault` no `cancel` é o que impede o `<dialog>` de fechar
    // sozinho: sem isso o Esc fecharia no nível do elemento, antes de qualquer
    // decisão deste componente.
    event?.preventDefault();
    if (!this.permiteSair()) return;
    this.visible.set(false);
  }

  private concluirFechamento(): void {
    if (this.restoreFocus()) this.lastFocusedElement?.focus();
    this.lastFocusedElement = null;
    this.closed.emit();
  }

  private openDialog(dialog: HTMLDialogElement): void {
    if (dialog.open) return;
    this.lastFocusedElement =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    queueMicrotask(() => this.closeButtonRef()?.nativeElement.focus());
  }
}
