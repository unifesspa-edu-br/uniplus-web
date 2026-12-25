import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { AlertComponent } from '@uniplus/shared-ui/components';
import { instanteLegivelComSegundos } from '@uniplus/shared-utils';

import type { ListaDaAnalise } from './analise-das-bancas';

/** A lista de conferência em vigor numa análise, com o botão de quem pode escolher outra. */
@Component({
  selector: 'sel-lista-da-analise',
  imports: [AlertComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lista-da-analise.component.html',
})
export class ListaDaAnaliseComponent {
  readonly lista = input.required<ListaDaAnalise>();
  readonly titulo = input.required<string>();
  readonly podeAlterar = input.required<boolean>();
  readonly escolher = output<void>();

  /** A lista declarada no edital não tem quem a tenha escolhido. */
  protected readonly autoria = computed(() => {
    const emVigor = this.lista().emVigor;
    if (!emVigor?.escolhidaPorNome || !emVigor.escolhidaEm) return null;
    const quando = instanteLegivelComSegundos(emVigor.escolhidaEm);
    return `Escolha registrada por ${emVigor.escolhidaPorNome} em ${quando}.`;
  });
}
