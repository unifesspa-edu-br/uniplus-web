import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { LinhaDaSessao } from './linha-da-sessao';
import { LocalDaSessaoComponent } from './local-da-sessao.component';

@Component({
  selector: 'sel-tabela-das-sessoes',
  standalone: true,
  imports: [LocalDaSessaoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tabela-das-sessoes.component.html',
})
export class TabelaDasSessoesComponent {
  readonly linhas = input.required<readonly LinhaDaSessao[]>();
}
