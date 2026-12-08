import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  input,
  model,
  output,
  viewChild,
  untracked,
} from '@angular/core';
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
      [attr.closedby]="dismissible() ? null : 'none'"
      (cancel)="close($event)"
      (close)="onNativeClose()"
    >
      <div class="uni-dialog__panel">
        <div class="uni-dialog__header">
          <h3 [id]="headingId" class="uni-dialog__title">{{ heading() }}</h3>
          <button
            #closeButton
            type="button"
            class="btn btn--tertiary btn--icon-only btn--rect"
            aria-label="Fechar"
            [disabled]="!dismissible()"
            (click)="close()"
          >
            &times;
          </button>
        </div>
        <div class="uni-dialog__body" [uiRolagemFocavel]="headingId">
          <ng-content />
        </div>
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
   * Se o diálogo pode ser dispensado por quem o vê. `false` fecha os três
   * caminhos de saída — Esc, o botão de fechar e o clique fora — para as
   * situações em que sair não é uma opção real: uma operação irreversível já
   * em curso, por exemplo, em que o diálogo é a única coisa na tela dizendo
   * que ela está acontecendo. Quem o abre continua responsável por fechá-lo
   * pelo `visible`.
   */
  readonly dismissible = input<boolean>(true);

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
  /** `close()` devolve o foco na hora e entrega o evento depois, com o fechamento já concluído. */
  private fechamentosJaConcluidos = 0;
  private lastFocusedElement: HTMLElement | null = null;
  protected readonly headingId = `ui-dialog-heading-${++dialogIdSeed}`;

  constructor() {
    this.acompanharVisibilidade();
  }

  private acompanharVisibilidade(): void {
    effect(() => {
      const dialog = this.dialogRef()?.nativeElement;
      if (!dialog) return;
      if (this.visible()) this.openDialog(dialog);
      else this.closeDialog(dialog);
    });
  }

  protected close(event?: Event): void {
    // `preventDefault` no `cancel` é o que impede o `<dialog>` de fechar
    // sozinho: sem isso o Esc fecharia no nível do elemento, antes de qualquer
    // decisão deste componente.
    event?.preventDefault();
    if (!this.dismissible()) return;
    this.visible.set(false);
  }

  protected onNativeClose(): void {
    if (this.fechamentosJaConcluidos > 0) {
      this.fechamentosJaConcluidos--;
      return;
    }
    if (this.visible()) this.visible.set(false);
    this.concluirFechamento();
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

  private closeDialog(dialog: HTMLDialogElement): void {
    if (!dialog.open) return;
    if (typeof dialog.close === 'function') {
      this.fechamentosJaConcluidos++;
      dialog.close();
    } else {
      dialog.removeAttribute('open');
    }
    untracked(() => this.concluirFechamento());
  }
}
