import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DialogComponent } from '../dialog/dialog';

let proximoAviso = 0;

/**
 * O aviso de que um pedaço do aplicativo não pôde ser baixado. Só apresenta: quem o usa decide o que
 * fazer ao recarregar e ao seguir sem ele. Fechar pelo botão ou por Esc é seguir sem ele.
 */
@Component({
  selector: 'ui-aviso-de-falha-ao-carregar',
  imports: [DialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog
      [visible]="aberto()"
      [heading]="titulo()"
      [describedBy]="idDoTexto"
      (visibleChange)="mudouVisibilidade($event)"
    >
      <p [id]="idDoTexto">{{ texto() }}</p>
      <div uiDialogFooter class="acoes-do-aviso">
        <button type="button" class="btn btn--quebrar-linha" (click)="recarregar.emit()">
          Recarregar
        </button>
        <button
          type="button"
          class="btn btn--secondary btn--quebrar-linha"
          (click)="continuar.emit()"
        >
          {{ rotuloDeContinuar() }}
        </button>
      </div>
    </ui-dialog>
  `,
  styles: `
    .acoes-do-aviso {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: var(--space-2);
      min-width: 0;
    }
  `,
})
export class AvisoDeFalhaAoCarregarComponent {
  readonly aberto = input.required<boolean>();
  readonly titulo = input.required<string>();
  readonly texto = input.required<string>();
  readonly rotuloDeContinuar = input.required<string>();
  readonly continuar = output<void>();
  readonly recarregar = output<void>();

  protected readonly idDoTexto = `ui-aviso-de-falha-ao-carregar-${++proximoAviso}`;

  protected mudouVisibilidade(visivel: boolean): void {
    if (!visivel && this.aberto()) this.continuar.emit();
  }
}
