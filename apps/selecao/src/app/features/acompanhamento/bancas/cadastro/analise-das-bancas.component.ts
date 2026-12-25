import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { AlertComponent } from '@uniplus/shared-ui/components';

import { BancaDoProcessoComponent } from '../banca-do-processo.component';
import type { AnaliseDasBancas, BancaDaAnalise } from './analise-das-bancas';
import { DadosDaBancaComponent } from './dados-da-banca.component';
import { ListaDaAnaliseComponent } from './lista-da-analise.component';
import { periodoPorExtenso } from './periodo-do-cronograma';
import { RegrasDoEditalComponent } from './regras-do-edital.component';
import {
  TEXTO_DE_UMA_SO_BANCA,
  TEXTO_DO_LIMITE_DO_CRONOGRAMA,
  TEXTO_SEM_BANCA,
} from './textos-do-cadastro';

/**
 * O painel de uma análise: as regras do edital, só para leitura, e as bancas que a unidade cadastrou,
 * cada uma com a composição dela. Quem só consulta não vê ações.
 */
@Component({
  selector: 'sel-analise-das-bancas',
  imports: [
    AlertComponent,
    BancaDoProcessoComponent,
    DadosDaBancaComponent,
    ListaDaAnaliseComponent,
    RegrasDoEditalComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analise-das-bancas.component.html',
  styleUrl: './analise-das-bancas.component.css',
})
export class AnaliseDasBancasComponent {
  readonly analise = input.required<AnaliseDasBancas>();
  /** Identificador único na página, para os títulos. */
  readonly idBase = input.required<string>();
  readonly destinosDasSessoes = input<ReadonlyMap<string, readonly string[]>>(new Map());
  readonly destinosDosRecursos = input<ReadonlyMap<string, readonly string[]>>(new Map());

  protected readonly textoSemBanca = TEXTO_SEM_BANCA;
  protected readonly textoDeUmaSoBanca = TEXTO_DE_UMA_SO_BANCA;
  protected readonly textoDoLimite = TEXTO_DO_LIMITE_DO_CRONOGRAMA;
  protected readonly porExtenso = periodoPorExtenso;

  protected quantidade(valor: number | null, uma: string, varias: string): string | null {
    return valor === null ? null : `${valor} ${valor === 1 ? uma : varias}`;
  }

  readonly cadastrar = output<void>();
  readonly definirEntrevista = output<void>();
  readonly escolherLista = output<void>();
  readonly alterar = output<BancaDaAnalise>();
  readonly encerrar = output<BancaDaAnalise>();
}
