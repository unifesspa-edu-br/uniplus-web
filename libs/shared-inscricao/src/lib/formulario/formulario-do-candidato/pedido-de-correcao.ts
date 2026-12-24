import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** O pedido de reenvio que trouxe a pessoa ao documento, como se lê no cartão que recebe o arquivo. */
export interface PedidoDeCorrecao {
  /** O endereço do documento pedido (`campoDaExigencia`), que pode usar o arquivo de outro. */
  readonly campo: string;
  readonly nome: string;
  readonly pessoa: string | null;
  readonly motivo: string | null;
  /** O que quem confere escreveu; pode revelar dado sensível da pessoa. */
  readonly texto: string | null;
}

/** O nome vem junto porque o pedido pode ser de um documento que usa o arquivo deste. */
@Component({
  selector: 'insc-pedido-de-correcao',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="pedido-de-correcao__item">{{ item() }}</p>
    @if (pedido().motivo; as motivo) {
      <p>Motivo: {{ motivo }}</p>
    }
    @if (pedido().texto; as texto) {
      <p class="pedido-de-correcao__texto">{{ texto }}</p>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-2);
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    p {
      margin: 0;
    }
    .pedido-de-correcao__item {
      font-weight: var(--weight-semibold);
    }
    .pedido-de-correcao__texto {
      white-space: pre-line;
    }
  `,
})
export class PedidoDeCorrecaoComponent {
  readonly pedido = input.required<PedidoDeCorrecao>();
  protected readonly item = computed(() => {
    const { nome, pessoa } = this.pedido();
    return pessoa ? `Pedido sobre ${nome}, de ${pessoa}` : `Pedido sobre ${nome}`;
  });
}
