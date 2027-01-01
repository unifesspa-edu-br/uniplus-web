import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { ListaPorCursor } from '@uniplus/shared-core/http';
import {
  AlertComponent,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  ListFooterComponent,
  SpinnerComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import { LISTA_NAO_DISPONIVEL } from './lista-nao-disponivel';

/** Vinte pessoas por página, como a unidade lê a relação. */
export const PESSOAS_POR_PAGINA = 20;

export interface ListaIndisponivel {
  readonly titulo: string;
  readonly texto: string;
}

/**
 * Uma lista de convocados por páginas: o total, a volta à primeira página, a falha, os estados sem
 * linhas e a paginação. Quem usa projeta a tabela em `[tabela]`; `[antesDaLista]` e `[depoisDaLista]`
 * recebem o que for do assunto de quem usa.
 */
@Component({
  selector: 'sel-lista-paginada-de-convocados',
  standalone: true,
  imports: [
    AlertComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    ListFooterComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lista-paginada-de-convocados.component.html',
  styleUrl: './lista-paginada-de-convocados.component.css',
})
export class ListaPaginadaDeConvocadosComponent {
  readonly lista = input.required<ListaPorCursor<unknown>>();
  readonly registro = input.required<string | null>();
  readonly total = input.required<string>();
  /** Há busca ou filtro em uso: sem linhas, a lista não está vazia, só não há quem atenda. */
  readonly filtrando = input.required<boolean>();
  readonly rotuloDaPaginacao = input.required<string>();
  /** Para onde o foco vai depois de uma nova tentativa que deu certo. */
  readonly destinoDoFoco = input.required<() => HTMLElement | null>();
  /** A recusa da API que tem texto próprio de quem usa a lista. */
  readonly indisponivel = input<ListaIndisponivel | null>(null);
  readonly limparFiltros = output<void>();

  protected readonly opcoesLimite = [10, PESSOAS_POR_PAGINA, 50, 100];
  protected readonly naoDisponivel = LISTA_NAO_DISPONIVEL;
  private readonly semNinguem = computed(() => {
    const lista = this.lista();
    const { anterior, proximo } = lista.cursores();
    const vazia = lista.situacao().estado === 'lido' && lista.itens().length === 0;
    return vazia && anterior === null && proximo === null;
  });
  /** Sem ninguém na lista, ou sem ninguém para os filtros em uso. */
  protected readonly vazio = computed(() => {
    if (!this.semNinguem()) return null;
    return this.filtrando() ? 'sem-resultado' : 'ninguem';
  });

  protected readonly leitura = acompanharLeitura({
    falha: computed(() => this.falhaDaLista()),
    pendente: computed(() => this.lista().carregando()),
    recarregar: () => this.lista().tentarNovamente(),
    registro: this.registro,
    destino: () => this.destinoDoFoco()(),
    recusada: computed(() => this.indisponivel() !== null),
  });

  protected aoTrocarLimite(valor: number | null): void {
    if (valor !== null) this.lista().trocarLimite(valor);
  }

  private falhaDaLista(): string | null {
    const situacao = this.lista().situacao();
    const relevante = situacao.estado === 'falha' && this.indisponivel() === null;
    return relevante ? situacao.mensagem : null;
  }
}
