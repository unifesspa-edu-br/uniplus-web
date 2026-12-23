import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { CalculoDaClassificacaoDoItem } from '@uniplus/shared-data/selecao';
import {
  EmptyStateComponent,
  EstadoDaLeituraComponent,
  ListFooterComponent,
  type LeituraPorCursor,
} from '@uniplus/shared-ui/components';
import { instanteLegivel } from '../../processo-seletivo/wizard/shared/fuso-institucional';

/** Os cálculos registrados do item, do mais recente para o mais antigo. */
@Component({
  selector: 'sel-lista-de-calculos',
  standalone: true,
  imports: [EmptyStateComponent, EstadoDaLeituraComponent, ListFooterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lista-de-calculos.component.html',
})
export class ListaDeCalculosComponent {
  readonly lista = input.required<LeituraPorCursor<CalculoDaClassificacaoDoItem>>();
  /** O cálculo cujos totais estão na tela. */
  readonly emTela = input.required<string | null>();
  readonly verTotais = output<string>();

  protected readonly linhas = computed(() =>
    this.lista()
      .itens()
      .map((calculo) => ({
        ...calculo,
        calculadoEm: instanteLegivel(calculo.calculadoEm),
        autor: calculo.calculadoPorNome ?? 'Não informado',
      })),
  );
}
