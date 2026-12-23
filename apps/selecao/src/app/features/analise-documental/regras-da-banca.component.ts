import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ResumoDosCadastrosDaBancaDto } from '@uniplus/shared-data/selecao';

import { quantidadeDeCadastros } from './regras-para-assumir';

/** Quantos cadastros a pessoa tem em análise e o limite de cada chamada. */
@Component({
  selector: 'sel-regras-da-banca',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p>Você tem {{ emAnalise() }} em análise.</p>
    @if (limites().length > 0) {
      <ul>
        @for (limite of limites(); track limite.id) {
          <li>{{ limite.texto }}</li>
        }
      </ul>
    }
  `,
})
export class RegrasDaBancaComponent {
  readonly resumo = input.required<ResumoDosCadastrosDaBancaDto>();
  protected readonly emAnalise = computed(() =>
    quantidadeDeCadastros(this.resumo().minhasEmAnalise),
  );
  protected readonly limites = computed(() =>
    this.resumo().chamadas.map(({ id, numero, limite }) => ({
      id,
      texto:
        limite === null
          ? `Chamada ${numero}: sem limite de cadastros em análise por pessoa.`
          : `Chamada ${numero}: no máximo ${quantidadeDeCadastros(limite)} em análise por pessoa.`,
    })),
  );
}
