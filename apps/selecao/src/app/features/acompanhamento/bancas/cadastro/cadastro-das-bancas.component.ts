import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type {
  AnaliseComBancasDoProcessoDto,
  ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';

import { BancasCadastradasDaFaseComponent } from './bancas-cadastradas-da-fase.component';

/**
 * As bancas de cada análise do processo, fase a fase, com o cadastro que a unidade faz delas. As
 * fases são as das análises em que a unidade cuida de alguma banca.
 */
@Component({
  selector: 'sel-cadastro-das-bancas',
  imports: [BancasCadastradasDaFaseComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (fase of fases(); track fase.id) {
      <sel-bancas-cadastradas-da-fase
        [processo]="processo()"
        [faseId]="fase.id"
        [nomeDaFase]="fase.nome"
        [destinosDasSessoes]="destinosDasSessoes()"
        [destinosDosRecursos]="destinosDosRecursos()"
      />
    }
  `,
  styles: `
    :host,
    sel-bancas-cadastradas-da-fase {
      display: flex;
      flex-direction: column;
      gap: var(--space-4);
    }
  `,
})
export class CadastroDasBancasComponent {
  readonly processo = input.required<ProcessoSeletivoDto>();
  readonly analises = input.required<readonly AnaliseComBancasDoProcessoDto[]>();
  readonly destinosDasSessoes = input<ReadonlyMap<string, readonly string[]>>(new Map());
  readonly destinosDosRecursos = input<ReadonlyMap<string, readonly string[]>>(new Map());

  protected readonly fases = computed(() => [
    ...new Map(this.analises().map(({ fase }) => [fase.id, fase])).values(),
  ]);
}
