import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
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
    @if (item().link; as link) {
      <a
        class="btn btn--secondary btn--sm btn--quebrar-linha"
        [routerLink]="link.rota"
        [queryParams]="link.consulta"
        [attr.aria-label]="nomeDoLink()"
        >Enviar de novo</a
      >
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
  /** Num só texto, para o leitor de tela não receber espaço antes dos dois-pontos. */
  protected readonly nomeDoLink = computed(() => {
    const { nome, pessoa } = this.item();
    return `Enviar de novo: ${nome}${pessoa ? `, de ${pessoa}` : ''}`;
  });
}
