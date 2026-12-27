import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import type { ItemDeConferenciaDto } from '@uniplus/shared-data/selecao';

import { GravacaoDoRascunho } from './gravacao-do-rascunho';
import { ListaDeConferenciaComponent } from './lista-de-conferencia.component';

/** A lista de conferência que grava o que a pessoa marca. */
@Component({
  selector: 'sel-conferencia-com-gravacao',
  standalone: true,
  imports: [ListaDeConferenciaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sel-lista-de-conferencia
      [itens]="itens()"
      [respostas]="gravacao.marcacoes.gravado()"
      [porGravar]="gravacao.marcacoes.porGravar()"
      [gravacao]="gravacao.marcacoes.situacoes()"
      [erros]="erros()"
      [desativada]="desativada()"
      (marcou)="gravacao.marcar($event)"
    />
  `,
})
export class ConferenciaComGravacaoComponent {
  readonly itens = input.required<readonly ItemDeConferenciaDto[]>();
  /** O problema de cada item fora da gravação, pela chave. */
  readonly erros = input<Readonly<Record<string, string>>>({});
  readonly desativada = input(false);
  protected readonly gravacao = inject(GravacaoDoRascunho);
}
