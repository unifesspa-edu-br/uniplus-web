import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { PedidoDeReenvioFeitoDto } from '@uniplus/shared-data/selecao';

import { momentoEmBelem } from './momento';

/** Os pedidos de reenvio de um documento ou dado que a pessoa candidata já recebeu. */
@Component({
  selector: 'sel-pedidos-feitos',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (pedidos().length > 0) {
      <ul class="u-list" [attr.aria-label]="'Pedidos de reenvio: ' + titulo()">
        @for (pedido of pedidos(); track pedido.itemDoPedidoId) {
          <li>
            <p>Reenvio pedido em {{ momento(pedido.pedidoEm) }}: {{ pedido.motivo.descricao }}</p>
            @if (pedido.explicacao; as explicacao) {
              <p>Explicação: {{ explicacao }}</p>
            }
            <p class="field__hint">Situação do pedido: {{ pedido.situacao.rotulo }}</p>
          </li>
        }
      </ul>
    }
  `,
})
export class PedidosFeitosComponent {
  readonly titulo = input.required<string>();
  /** Do mais recente ao mais antigo. */
  readonly pedidos = input.required<readonly PedidoDeReenvioFeitoDto[]>();
  protected readonly momento = momentoEmBelem;
}
