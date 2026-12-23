import { ChangeDetectionStrategy, Component, ElementRef, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AlertComponent, RecusaDoCampoComponent } from '@uniplus/shared-ui/components';

import type { ResultadoDoReenvio } from './gravacao-do-reenvio';

/** Como terminou o reenvio de um pedido, no início do bloco dele. Recebe o foco quando algo o impediu. */
@Component({
  selector: 'ptl-resultado-do-reenvio',
  standalone: true,
  imports: [AlertComponent, RecusaDoCampoComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { tabindex: '-1' },
  template: `
    @let atual = resultado();
    @switch (atual.tipo) {
      @case ('recebido') {
        <ui-alert variant="success" heading="Itens recebidos" [dynamic]="false">
          @if (atual.comprovante; as comprovante) {
            <a [routerLink]="comprovante.rota">{{ comprovante.nome }}</a>
          } @else {
            O comprovante sai quando a verificação dos arquivos terminar.
          }
        </ui-alert>
      }
      @case ('conflito') {
        <ui-alert
          variant="warning"
          heading="O formulário mudou em outra aba ou aparelho"
          [dynamic]="false"
        >
          Confira os itens e reenvie.
        </ui-alert>
      }
      @case ('semConfirmacao') {
        <ui-alert
          variant="warning"
          heading="Não foi possível confirmar o reenvio"
          [dynamic]="false"
        >
          Tente de novo: se o primeiro tiver chegado, não será feito outro.
        </ui-alert>
      }
      @case ('recusado') {
        <ui-alert variant="danger" heading="Nenhum item foi reenviado" [dynamic]="false">
          @if (atual.recusas.doPedido.length > 0) {
            <ui-recusa-do-campo [recusas]="atual.recusas.doPedido" />
          }
          @if (atual.recusas.dosItens.size > 0) {
            <p>Veja o motivo junto de cada item.</p>
          }
        </ui-alert>
      }
    }
  `,
  styles: `
    :host {
      display: block;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }

    p {
      margin: 0;
    }
  `,
})
export class ResultadoDoReenvioComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly resultado = input.required<ResultadoDoReenvio>();

  focar(): void {
    this.host.focus();
  }
}
