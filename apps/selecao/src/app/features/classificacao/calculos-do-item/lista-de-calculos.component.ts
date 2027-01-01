import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { ListaPorCursor } from '@uniplus/shared-core/http';
import type { CalculoDaClassificacaoDoItem } from '@uniplus/shared-data/selecao';
import {
  acompanharLeitura,
  AlertComponent,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  ListFooterComponent,
} from '@uniplus/shared-ui/components';
import { instanteLegivel } from '@uniplus/shared-utils';
import { publicacaoDoItem } from '../item-do-resultado';

/** Os cálculos registrados do item, do mais recente para o mais antigo. */
@Component({
  selector: 'sel-lista-de-calculos',
  standalone: true,
  imports: [AlertComponent, EmptyStateComponent, FalhaDeLeituraComponent, ListFooterComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lista-de-calculos.component.html',
})
export class ListaDeCalculosComponent {
  readonly lista = input.required<ListaPorCursor<CalculoDaClassificacaoDoItem>>();
  /** O cálculo cujos totais estão na tela. */
  readonly emTela = input.required<string | null>();
  /** O item do edital cujos cálculos são lidos. */
  readonly registro = input.required<string | null>();
  readonly verTotais = output<string>();

  protected readonly leitura = acompanharLeitura({
    falha: computed(() => {
      const situacao = this.lista().situacao();
      return situacao.estado === 'falha' ? situacao.mensagem : null;
    }),
    pendente: computed(() => this.lista().carregando()),
    recarregar: () => this.lista().tentarNovamente(),
    registro: this.registro,
    destino: () => document.getElementById('calculos-registrados'),
    recusada: computed(() => {
      const { estado } = this.lista().situacao();
      return estado === 'nao-encontrado' || estado === 'acesso-negado';
    }),
  });

  protected readonly linhas = computed(() =>
    this.lista()
      .itens()
      .map((calculo) => ({
        ...calculo,
        publicacao: publicacaoDoItem(calculo.cicloDoItem),
        calculadoEm: instanteLegivel(calculo.calculadoEm),
        autor: calculo.calculadoPorNome ?? 'Não informado',
      })),
  );
}
