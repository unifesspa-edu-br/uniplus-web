import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';

type OpcoesDoDadoDto = ProcessoSeletivoDto['opcoesDosDados'][number];

@Component({
  selector: 'sel-configuracao-dos-dados',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (dado of dados(); track dado.dadoCodigo) {
      <section [attr.aria-label]="nomeDoDado(dado.dadoCodigo)">
        <h4>{{ nomeDoDado(dado.dadoCodigo) }}</h4>
        <ul class="u-list">
          @for (opcao of dado.opcoes; track opcao.codigo) {
            <li>{{ opcao.rotulo }}</li>
          } @empty {
            <li>Nenhuma opção configurada.</li>
          }
        </ul>
        <p>Mínimo de escolhas: {{ dado.quantidadeMinimaDeEscolhas }}.</p>
        <p>Máximo de escolhas: {{ dado.quantidadeMaximaDeEscolhas ?? 'sem limite' }}.</p>
        @if (dado.dadoCodigo === 'EDICOES_DO_ENEM') {
          <button class="btn btn--tertiary" type="button" (click)="irParaFormula.emit()">
            Ir para a configuração das edições do ENEM
          </button>
        }
      </section>
    }
  `,
})
export class ConfiguracaoDosDadosComponent {
  protected nomeDoDado(codigo: string): string {
    return codigo === 'EDICOES_DO_ENEM' ? 'Opções de edições do Enem' : 'Opções do dado';
  }

  readonly dados = input<readonly OpcoesDoDadoDto[]>([]);
  readonly irParaFormula = output<void>();
}
