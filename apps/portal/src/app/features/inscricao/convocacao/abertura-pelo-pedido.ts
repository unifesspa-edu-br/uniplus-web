import { DOCUMENT } from '@angular/common';
import { Injectable, type Signal, effect, inject, untracked } from '@angular/core';
import type { FormularioDoCandidatoComponent } from '@uniplus/shared-inscricao/formulario';

import { PedidosDoFormulario } from './pedidos-do-formulario';

/**
 * Leva a pessoa ao documento do pedido que ela escolheu na página dos pedidos. O foco vai uma vez só, e
 * não sai de onde ela já está mexendo. Provida pela página.
 */
@Injectable()
export class AberturaPeloPedido {
  private readonly pedidos = inject(PedidosDoFormulario);
  private readonly document = inject(DOCUMENT);
  private atendido: string | null = null;

  /** Chamar ao construir a página, com o item que o endereço aponta. */
  acompanhar(
    item: Signal<string | undefined>,
    naTela: Signal<FormularioDoCandidatoComponent | undefined>,
  ): void {
    effect(() => {
      const escolhido = item() ?? null;
      untracked(() => this.pedidos.item.set(escolhido));
    });
    effect(() => this.abrir(naTela()));
  }

  private abrir(formulario: FormularioDoCandidatoComponent | undefined): void {
    const pedido = this.pedidos.pedidoDeCorrecao();
    const item = untracked(this.pedidos.item);
    if (!formulario || !pedido || item === this.atendido) return;
    if (!this.focoLivre()) return;
    if (formulario.irAoDocumento(pedido.campo)) this.atendido = item;
  }

  /** No começo da página o foco está no título dela, ou em lugar nenhum. */
  private focoLivre(): boolean {
    const ativo = this.document.activeElement;
    return !ativo || ativo.matches('body, h1');
  }
}
