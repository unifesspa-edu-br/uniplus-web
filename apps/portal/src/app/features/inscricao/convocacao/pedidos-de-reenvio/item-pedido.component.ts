import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { ItemNaTela } from './pedidos-por-formulario';

/** Um item pedido de volta: o que é, o motivo, o que quem confere escreveu e em que situação está. */
@Component({
  selector: 'ptl-item-pedido',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h4 class="item__nome">{{ item().nome }}</h4>
    @if (item().pessoa; as pessoa) {
      <p class="item__pessoa">De: {{ pessoa }}</p>
    }
    @if (item().justificativa.motivo; as motivo) {
      <p class="item__motivo">Motivo: {{ motivo }}</p>
    }
    @if (item().justificativa.explicacao; as explicacao) {
      <p class="item__explicacao">{{ explicacao }}</p>
    }
    <p class="item__situacao">{{ item().situacao }}</p>
    @if (item().comprovante; as comprovante) {
      <a class="btn btn--tertiary btn--sm btn--quebrar-linha" [routerLink]="comprovante.rota">{{
        comprovante.nome
      }}</a>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      justify-items: start;
      gap: var(--space-2);
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }

    .item__nome,
    .item__pessoa,
    .item__motivo,
    .item__explicacao,
    .item__situacao {
      margin: 0;
    }

    .item__nome {
      font-size: var(--text-md);
    }

    .item__explicacao {
      white-space: pre-line;
    }

    .item__situacao {
      font-weight: var(--weight-semibold);
    }
  `,
})
export class ItemPedidoComponent {
  readonly item = input.required<ItemNaTela>();
}
