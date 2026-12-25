import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { DistribuicaoDaFaseComponent } from './distribuicao-da-fase.component';
import type { FaseComAnalises } from './fases-com-analises';

/**
 * O painel da aba Bancas em que a unidade vê e define o modo de distribuição das pessoas entre as
 * bancas de cada análise. A escolha é da operação das bancas e não muda o edital.
 */
@Component({
  selector: 'sel-distribuicao-entre-bancas',
  standalone: true,
  imports: [DistribuicaoDaFaseComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './distribuicao.css',
  template: `
    <section class="panel" aria-labelledby="distribuicao-titulo">
      <div class="panel-head">
        <div class="panel-head__title">
          <h3 id="distribuicao-titulo">Distribuição das pessoas entre as bancas</h3>
        </div>
      </div>
      <div class="panel-body distribuicao__conteudo">
        @if (fases().length === 0) {
          <p>
            Nenhuma análise das bancas da sua unidade distribui pessoas entre bancas. A distribuição
            existe nas fases organizadas em chamadas que declaram bancas.
          </p>
        } @else {
          <p>
            Em cada análise, escolha se o sistema distribui as pessoas entre as bancas ou se a
            unidade indica a banca de cada uma. A escolha não muda o edital.
          </p>
          @for (fase of fases(); track fase.faseId) {
            <sel-distribuicao-da-fase [processoId]="processoId()" [fase]="fase" />
          }
        }
      </div>
    </section>
  `,
})
export class DistribuicaoEntreBancasComponent {
  readonly processoId = input.required<string>();
  readonly fases = input.required<readonly FaseComAnalises[]>();
}
