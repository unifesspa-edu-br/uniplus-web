import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ResumoDosCadastrosDaBancaDto } from '@uniplus/shared-data/selecao';

import { quantidadeDeCadastros } from './regras-para-assumir';

/** Quantos cadastros a pessoa tem em análise e o limite de cada chamada. */
@Component({
  selector: 'sel-regras-da-banca',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p>Você tem {{ comAPessoa() }} {{ emAndamento() }}.</p>
    @if (comReenvio(); as quantidade) {
      <p>
        <strong>{{ quantidade }} com reenvio para rever.</strong>
      </p>
    }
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
  readonly emAndamento = input('em análise');
  protected readonly comAPessoa = computed(() =>
    quantidadeDeCadastros(this.resumo().minhasEmAnalise),
  );
  protected readonly comReenvio = computed(() => {
    const quantidade = this.resumo().minhasComReenvioParaRever;
    return quantidade ? quantidadeDeCadastros(quantidade) : null;
  });
  protected readonly limites = computed(() =>
    this.resumo().chamadas.map(({ id, numero, limite }) => ({
      id,
      texto:
        limite === null
          ? `Chamada ${numero}: sem limite de cadastros em análise por pessoa.`
          : `Chamada ${numero}: no máximo ${quantidadeDeCadastros(limite)} ${this.emAndamento()} por pessoa.`,
    })),
  );
}
