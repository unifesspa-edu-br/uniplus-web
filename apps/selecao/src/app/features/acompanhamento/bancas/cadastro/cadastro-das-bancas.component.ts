import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { AnaliseComBancasDoProcessoDto } from '@uniplus/shared-data/selecao';

import { CatalogoDeAtos } from '../../../processo-seletivo/wizard/passos/cronograma/catalogos/catalogo-de-atos.service';
import { BancasCadastradasDaFaseComponent } from './bancas-cadastradas-da-fase.component';

/**
 * As bancas de cada análise do processo, fase a fase, com o cadastro que a unidade faz delas. As
 * fases são as das análises em que a unidade cuida de alguma banca.
 */
@Component({
  selector: 'sel-cadastro-das-bancas',
  imports: [BancasCadastradasDaFaseComponent],
  providers: [CatalogoDeAtos],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (fase of fases(); track fase.id) {
      <sel-bancas-cadastradas-da-fase
        [processoId]="processoId()"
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
  readonly processoId = input.required<string>();
  readonly analises = input.required<readonly AnaliseComBancasDoProcessoDto[]>();
  readonly destinosDasSessoes = input<ReadonlyMap<string, readonly string[]>>(new Map());
  readonly destinosDosRecursos = input<ReadonlyMap<string, readonly string[]>>(new Map());

  protected readonly fases = computed(() => [
    ...new Map(this.analises().map(({ fase }) => [fase.id, fase])).values(),
  ]);

  constructor() {
    // Os nomes dos atos dos recursos de etapa.
    inject(CatalogoDeAtos).carregar();
  }
}
