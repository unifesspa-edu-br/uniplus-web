import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  EmptyStateComponent,
  PagerComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';

/**
 * O painel da lista de modalidades: título, contagem e estado vazio. A tabela entra
 * por projeção, para a lista não repassar os dados que só ela usa.
 */
@Component({
  selector: 'cfg-modalidades-lista',
  standalone: true,
  imports: [EmptyStateComponent, PagerComponent, SpinnerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './modalidades-lista.component.html',
})
export class ModalidadesListaComponent {
  /** Quantas modalidades a lista exibe; `null` quando ainda não há como contar. */
  readonly total = input.required<number | null>();
  readonly loading = input.required<boolean>();
  readonly errorMessage = input.required<string | null>();
  readonly temFiltroAtivo = input.required<boolean>();
  readonly temAnterior = input(false);
  readonly temProximo = input(false);
  readonly limpar = output<void>();
  readonly anterior = output<void>();
  readonly proximo = output<void>();
  /**
   * Ao fim da leitura, avisa quantas modalidades há; enquanto carrega, nada. Com busca ou filtro
   * o total é o do catálogo inteiro; sem eles, é só o da página lida.
   */
  protected readonly resumo = computed(() => {
    const total = this.total();
    if (this.loading() || this.errorMessage() || total === null) return '';
    const { singular, plural } = this.temFiltroAtivo()
      ? { singular: 'encontrada', plural: 'encontradas' }
      : { singular: 'nesta página', plural: 'nesta página' };
    return total === 1 ? `1 modalidade ${singular}.` : `${total} modalidades ${plural}.`;
  });
}
