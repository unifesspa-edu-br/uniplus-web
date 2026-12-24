import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { LinhaDaPessoa } from './linha-da-pessoa';

/** Quais colunas a tabela mostra, conforme o que a conta pode ver e o filtro escolhido. */
export interface ColunasDasPessoas {
  readonly nome: boolean;
  readonly modalidade: boolean;
  readonly tituloDaEspera: string;
  /** O que a célula diz de quem não tem colocação. */
  readonly semNaEspera: string;
}

/** As pessoas de um curso num cálculo. Nunca mostra CPF. */
@Component({
  selector: 'sel-tabela-das-pessoas',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tabela-das-pessoas.component.html',
  styleUrl: './tabela-das-pessoas.component.css',
})
export class TabelaDasPessoasComponent {
  readonly linhas = input.required<readonly LinhaDaPessoa[]>();
  readonly colunas = input.required<ColunasDasPessoas>();
  /** Identifica a tabela para o leitor de tela. */
  readonly titulo = input.required<string>();
}
