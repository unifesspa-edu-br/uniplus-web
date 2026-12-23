import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { SituacaoNoArquivo } from './situacao-no-arquivo';

/** Listas maiores que esta começam fechadas, com o total à vista. */
const ITENS_A_VISTA = 10;

/** O que entra, sai e muda em um grupo do resumo, com os detalhes de cada item. */
@Component({
  selector: 'sel-situacoes-do-arquivo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (situacao of situacoes(); track situacao.nome) {
      <details [open]="situacao.itens.length <= itensAVista">
        <summary>{{ situacao.nome }}: {{ situacao.total }}</summary>
        <ul class="u-list">
          @for (item of situacao.itens; track $index) {
            <li class="quebra-palavra-longa">
              {{ item }}
              @for (detalhe of situacao.detalhes?.[$index]; track $index) {
                @if (!detalhe.itens) {
                  <p>{{ detalhe.texto }}</p>
                } @else {
                  <details [open]="detalhe.itens.length <= itensAVista">
                    <summary>{{ detalhe.texto }}</summary>
                    <ul class="u-list">
                      @for (parte of detalhe.itens; track $index) {
                        <li class="quebra-palavra-longa">{{ parte }}</li>
                      }
                    </ul>
                  </details>
                }
              }
            </li>
          }
        </ul>
      </details>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
    }
    summary {
      cursor: pointer;
      min-block-size: var(--touch-min);
      padding-block: var(--space-2);
    }
  `,
})
export class SituacoesDoArquivoComponent {
  readonly situacoes = input.required<readonly SituacaoNoArquivo[]>();
  protected readonly itensAVista = ITENS_A_VISTA;
}
