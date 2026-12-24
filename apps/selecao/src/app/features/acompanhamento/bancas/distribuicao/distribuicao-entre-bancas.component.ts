import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';

import { DistribuicaoDaFaseComponent } from './distribuicao-da-fase.component';
import { fasesComAnalises } from './fases-com-analises';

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
            Este processo não tem análise que distribua pessoas entre bancas. A distribuição existe
            nas fases organizadas em chamadas que declaram bancas.
          </p>
        } @else {
          <p>
            Em cada análise, escolha se o sistema distribui as pessoas entre as bancas ou se a
            unidade indica a banca de cada uma. A escolha não muda o edital.
          </p>
          @for (fase of fases(); track fase.faseId) {
            <sel-distribuicao-da-fase [processo]="processo()" [fase]="fase" />
          }
        }
      </div>
    </section>
  `,
})
export class DistribuicaoEntreBancasComponent {
  readonly processo = input.required<ProcessoSeletivoDto>();
  readonly nomeDaFase = input.required<(codigo: string) => string>();

  protected readonly fases = computed(() => fasesComAnalises(this.processo(), this.nomeDaFase()));
}
