import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { TITULO_DA_IDENTIFICACAO, identificacaoDaPessoa } from './identificacao-da-pessoa';
import type { PessoaMarcada } from './marcacao-de-pessoas';

/** Quem vai no pedido, com a recusa do servidor ao lado da pessoa a que se refere. */
@Component({
  selector: 'sel-pessoas-do-envio',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="field__label">{{ titulo }} de quem participa</p>
    @if (recusaDaLista(); as recusa) {
      <p class="field__error">{{ recusa }}</p>
    }
    <ul class="table-responsive__pilha list-none p-0">
      @for (pessoa of pessoas(); track pessoa.convocacaoId) {
        <li>
          <span>{{ identificacao(pessoa) }}</span>
          @if (pessoa.participacaoAnteriorId) {
            <span> (deixa a sessão em que está)</span>
          }
          @for (recusa of recusas().get($index) ?? []; track recusa) {
            <p class="field__error">{{ recusa }}</p>
          }
        </li>
      }
    </ul>
  `,
})
export class PessoasDoEnvioComponent {
  readonly pessoas = input.required<readonly PessoaMarcada[]>();
  readonly recusas = input<ReadonlyMap<number, readonly string[]>>(new Map());
  /** A recusa do servidor sobre o conjunto, e não sobre uma pessoa. */
  readonly recusaDaLista = input<string>();

  protected readonly titulo = TITULO_DA_IDENTIFICACAO;
  protected readonly identificacao = identificacaoDaPessoa;
}
