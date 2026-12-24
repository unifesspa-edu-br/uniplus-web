import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { ItemPedidoComponent } from './item-pedido.component';
import type { PedidoNaTela } from './pedidos-por-formulario';

/** Um pedido de reenvio: quando foi feito, até quando vale e os itens dele. */
@Component({
  selector: 'ptl-pedido-de-reenvio',
  standalone: true,
  imports: [ItemPedidoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3 class="pedido__titulo">Pedido de {{ pedido().pedidoEm }}</h3>
    @if (pedido().fimDoPrazo; as fim) {
      <p class="pedido__prazo">Fim do prazo: {{ fim }}.</p>
    }
    <ul class="pedido__itens" role="list">
      @for (item of pedido().itens; track item.itemDoPedidoId) {
        <li class="pedido__item"><ptl-item-pedido [item]="item" /></li>
      }
    </ul>
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-3);
      min-inline-size: 0;
    }

    .pedido__titulo,
    .pedido__prazo {
      margin: 0;
      overflow-wrap: anywhere;
    }

    .pedido__titulo {
      font-size: var(--text-md);
    }

    .pedido__itens {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-4);
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .pedido__item {
      padding-block-start: var(--space-4);
      border-block-start: 1px solid var(--border-subtle);
    }
  `,
})
export class PedidoDeReenvioComponent {
  readonly pedido = input.required<PedidoNaTela>();
}
