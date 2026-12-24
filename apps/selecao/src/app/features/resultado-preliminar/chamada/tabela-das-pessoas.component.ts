import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { LinhaDaPessoa } from './linhas-das-pessoas';

/** As pessoas de um resultado preliminar. Nunca mostra CPF, texto de parecer, autoria ou voto. */
@Component({
  selector: 'sel-tabela-das-pessoas-do-resultado',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tabela-das-pessoas.component.html',
  styleUrl: './tabela-das-pessoas.component.css',
})
export class TabelaDasPessoasDoResultadoComponent {
  readonly linhas = input.required<readonly LinhaDaPessoa[]>();
  readonly comNumero = input.required<boolean>();
  readonly comParticipacao = input.required<boolean>();
  readonly comAnalises = input.required<boolean>();
  /** `id` do título da seção, que nomeia a tabela para o leitor de tela. */
  readonly idDoTitulo = input.required<string>();
}
