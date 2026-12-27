import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';
import { ConfirmDialogComponent } from '@uniplus/shared-ui/components';

import type { ResumoDaConclusao } from './montagem-da-conclusao';

function quantidadeDePedidos(quantidade: number): string {
  if (quantidade === 0) return 'Nenhum pedido de reenvio.';
  return quantidade === 1 ? '1 pedido de reenvio.' : `${quantidade} pedidos de reenvio.`;
}

/** O que a conclusão leva à pessoa candidata, para quem avalia confirmar. */
@Component({
  selector: 'sel-confirmar-conclusao-dialog',
  standalone: true,
  imports: [ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-confirm-dialog
      heading="Concluir a pré-análise?"
      message="A pessoa candidata só recebe os pedidos e o parecer preliminar agora, com a conclusão."
      confirmLabel="Concluir"
      [(visible)]="visivel"
      (confirmed)="confirmada.emit()"
      (cancelled)="cancelada.emit()"
    >
      <ul class="u-list">
        <li>{{ pedidos() }}</li>
        <li>{{ resumo().temParecer ? 'Com parecer preliminar.' : 'Sem parecer preliminar.' }}</li>
      </ul>
      @if (resumo().naoEntregues.length > 0) {
        <p>Estes pedidos não serão entregues, porque o prazo terminou:</p>
        <ul class="u-list" aria-label="Pedidos que não serão entregues">
          @for (nome of resumo().naoEntregues; track $index) {
            <li>{{ nome }}</li>
          }
        </ul>
        @if (!resumo().temParecer) {
          <p>Para avisar a pessoa candidata, cancele e escreva um parecer preliminar.</p>
        }
      }
      <p>
        Depois de concluir, você só pode reabrir se a pessoa candidata enviar algo novo dentro do
        prazo.
      </p>
    </ui-confirm-dialog>
  `,
})
export class ConfirmarConclusaoDialogComponent {
  readonly visivel = model.required<boolean>();
  readonly resumo = input.required<ResumoDaConclusao>();
  readonly confirmada = output<void>();
  readonly cancelada = output<void>();
  protected readonly pedidos = computed(() => quantidadeDePedidos(this.resumo().pedidos));
}
