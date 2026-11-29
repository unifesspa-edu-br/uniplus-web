import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';
import { TipoFaseDto } from '@uniplus/shared-data/configuracao';
import {
  EmptyStateComponent,
  FilterBarComponent,
  IconButtonComponent,
  PagerComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { devolverFocoDaLista } from '../../shared/foco';
import type { AndamentoDaEscrita } from '../../shared/escrita';

type Acao = 'editar' | 'remover';

@Component({
  selector: 'cfg-tipos-de-fase-lista',
  standalone: true,
  imports: [
    EmptyStateComponent,
    FilterBarComponent,
    IconButtonComponent,
    PagerComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tipos-de-fase-lista.component.html',
})
export class TiposDeFaseListaComponent {
  readonly fases = input.required<readonly TipoFaseDto[]>();
  readonly carregando = input.required<boolean>();
  readonly gravando = input.required<boolean>();
  readonly removendo = input.required<boolean>();
  readonly andamento = input.required<AndamentoDaEscrita | null>();
  readonly erro = input.required<string | null>();
  readonly temFiltro = input.required<boolean>();
  readonly temAnterior = input.required<boolean>();
  readonly temProximo = input.required<boolean>();
  readonly termoBusca = model.required<string>();
  readonly editar = output<TipoFaseDto>();
  readonly remover = output<TipoFaseDto>();
  readonly anterior = output<void>();
  readonly proximo = output<void>();

  protected readonly indisponivel = computed(() => this.carregando() || this.gravando());

  private readonly foco = devolverFocoDaLista({
    gravando: this.gravando,
    carregando: this.carregando,
    atributoDaLinha: 'data-fase-id',
    idDoTitulo: 'cfg-tipos-de-fase-list-title',
  });

  protected acionar(acao: Acao, fase: TipoFaseDto): void {
    this.foco.registrar({ acao, id: fase.id });
    (acao === 'editar' ? this.editar : this.remover).emit(fase);
  }

  protected nomeDaAcao(acao: Acao, codigo: string): string {
    return `${acao === 'editar' ? 'Editar' : 'Remover'} tipo de fase ${codigo}`;
  }
}
