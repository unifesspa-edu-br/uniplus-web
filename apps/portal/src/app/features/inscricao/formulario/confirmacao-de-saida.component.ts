import { ChangeDetectionStrategy, Component, HostListener, input, signal } from '@angular/core';
import { ConfirmDialogComponent } from '@uniplus/shared-ui/components';

@Component({
  selector: 'ptl-confirmacao-de-saida',
  standalone: true,
  imports: [ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-confirm-dialog
      [visible]="aberta()"
      [heading]="titulo()"
      [message]="mensagem()"
      confirmLabel="Sair"
      [cancelLabel]="rotuloParaContinuar()"
      (confirmed)="responder(true)"
      (cancelled)="responder(false)"
    />
  `,
})
export class ConfirmacaoDeSaidaComponent {
  readonly titulo = input('Sair da inscrição?');
  readonly rotuloParaContinuar = input('Continuar na inscrição');
  readonly mensagem = input('As alterações não enviadas serão perdidas.');
  readonly alterada = input(false);
  protected readonly aberta = signal(false);
  private conclusao: ((permitir: boolean) => void) | null = null;

  confirmar(): boolean | Promise<boolean> {
    if (!this.alterada()) return true;
    this.conclusao?.(false);
    this.aberta.set(true);
    return new Promise((resolve) => (this.conclusao = resolve));
  }

  protected responder(permitir: boolean): void {
    this.aberta.set(false);
    this.conclusao?.(permitir);
    this.conclusao = null;
  }

  @HostListener('window:beforeunload', ['$event'])
  protegerAoFechar(evento: BeforeUnloadEvent): void {
    if (!this.alterada()) return;
    evento.preventDefault();
    evento.returnValue = '';
  }
}
