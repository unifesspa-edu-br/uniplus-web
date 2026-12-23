import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type {
  RegrasDaChamadaDto,
  ResumoDosCadastrosDaBancaDto,
} from '@uniplus/shared-data/selecao';

import { quantidadeDeCadastros } from './regras-para-assumir';

function textoDoLimite({ numero, limite }: RegrasDaChamadaDto): string {
  const texto =
    limite === null
      ? 'sem limite de cadastros em análise por pessoa.'
      : `no máximo ${quantidadeDeCadastros(limite)} em análise por pessoa.`;
  if (numero === undefined) return texto.charAt(0).toUpperCase() + texto.slice(1);
  return `Chamada ${numero}: ${texto}`;
}

/** Quantos cadastros a pessoa tem em análise e o limite de cada chamada. */
@Component({
  selector: 'sel-regras-da-banca',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p>Você tem {{ emAnalise() }} em análise.</p>
    @if (limites().length > 0) {
      <ul>
        @for (limite of limites(); track limite) {
          <li>{{ limite }}</li>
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
  /** Sem o número, chamadas de mesmo limite dizem a mesma frase, que aparece uma vez. */
  protected readonly limites = computed(() => [
    ...new Set(this.resumo().chamadas.map(textoDoLimite)),
  ]);
}
