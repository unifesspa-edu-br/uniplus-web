import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { BancaDoProcessoComponent } from '../banca-do-processo.component';
import type { AnaliseDasBancas, BancaDaAnalise } from './analise-das-bancas';
import { DadosDaBancaComponent } from './dados-da-banca.component';
import { RegrasDoEditalComponent } from './regras-do-edital.component';

/**
 * O painel de uma análise: as regras do edital, só para leitura, e as bancas que a unidade cadastrou,
 * cada uma com a composição dela. Quem só consulta não vê ações.
 */
@Component({
  selector: 'sel-analise-das-bancas',
  imports: [BancaDoProcessoComponent, DadosDaBancaComponent, RegrasDoEditalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analise-das-bancas.component.html',
  styleUrl: './analise-das-bancas.component.css',
})
export class AnaliseDasBancasComponent {
  readonly analise = input.required<AnaliseDasBancas>();
  /** Identificador único na página, para os títulos. */
  readonly idBase = input.required<string>();
  readonly permiteMudar = input.required<boolean>();

  readonly cadastrar = output<void>();
  readonly alterar = output<BancaDaAnalise>();
  readonly encerrar = output<BancaDaAnalise>();
}
