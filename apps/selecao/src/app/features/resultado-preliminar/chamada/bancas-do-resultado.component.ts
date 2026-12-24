import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { BancaDoResultadoPreliminar } from '@uniplus/shared-data/selecao';
import { EmptyStateComponent } from '@uniplus/shared-ui/components';

const EM_LISTA = new Intl.ListFormat('pt-BR', { type: 'conjunction' });

/** Quantas avaliações da chamada cada banca recebeu, concluiu e ainda deve. */
@Component({
  selector: 'sel-bancas-do-resultado',
  standalone: true,
  imports: [EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bancas-do-resultado.component.html',
  styleUrl: './secao-da-conferencia.css',
})
export class BancasDoResultadoComponent {
  readonly bancas = input.required<readonly BancaDoResultadoPreliminar[]>();

  protected readonly comFalta = computed(() => {
    const nomes = this.bancas()
      .filter((banca) => banca.faltam > 0)
      .map((banca) => banca.nome);
    return nomes.length === 0 ? null : EM_LISTA.format(nomes);
  });
}
