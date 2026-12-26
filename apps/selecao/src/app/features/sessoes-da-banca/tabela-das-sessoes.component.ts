import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { LocalDaBancaDeAvaliacao } from '@uniplus/shared-data/selecao';

import { TITULO_DA_IDENTIFICACAO, identificacaoDaPessoa } from './identificacao-da-pessoa';
import type { LinhaDaSessao } from './linha-da-sessao';
import { LocalDaSessaoComponent } from './local-da-sessao.component';
import { SalasDaSessaoComponent } from './salas-da-sessao.component';

@Component({
  selector: 'sel-tabela-das-sessoes',
  standalone: true,
  imports: [LocalDaSessaoComponent, SalasDaSessaoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tabela-das-sessoes.component.html',
})
export class TabelaDasSessoesComponent {
  readonly linhas = input.required<readonly LinhaDaSessao[]>();
  readonly local = input.required<LocalDaBancaDeAvaliacao>();
  readonly podeAbrirLinks = input(false);
  /** Algo na tabela mostrou que a lista está desatualizada. */
  readonly releituraPedida = output<void>();
  protected readonly tituloDaIdentificacao = TITULO_DA_IDENTIFICACAO;
  protected readonly identificacao = identificacaoDaPessoa;
}
