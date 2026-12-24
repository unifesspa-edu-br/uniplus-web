import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  model,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import type { ListaDeConferenciaView } from '@uniplus/shared-data/configuracao';
import {
  EmptyStateComponent,
  FilterBarComponent,
  FilterChipsComponent,
  IconButtonComponent,
  PagerComponent,
  SpinnerComponent,
  TagComponent,
  type UiFiltroAtivo,
  type UiFilterChipOption,
} from '@uniplus/shared-ui/components';
import { devolverFocoDaLista } from '../../shared/foco';

const SITUACOES: readonly UiFilterChipOption[] = [
  { value: 'true', label: 'Ativas' },
  { value: 'false', label: 'Desativadas' },
  { value: '', label: 'Todas' },
];

@Component({
  selector: 'cfg-listas-de-conferencia-lista',
  imports: [
    RouterLink,
    EmptyStateComponent,
    FilterBarComponent,
    FilterChipsComponent,
    IconButtonComponent,
    PagerComponent,
    SpinnerComponent,
    TagComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './listas-de-conferencia-lista.component.html',
  host: { class: 'cfg-page' },
})
export class ListasDeConferenciaListaComponent {
  readonly termoBusca = model('');
  readonly filtroSituacao = model('');
  readonly listas = input.required<readonly ListaDeConferenciaView[]>();
  readonly carregando = input.required<boolean>();
  readonly comFalha = input.required<boolean>();
  readonly anterior = input.required<string | null>();
  readonly proximo = input.required<string | null>();
  readonly gravando = input.required<boolean>();
  readonly confirmando = input.required<boolean>();
  readonly mudarSituacao = output<ListaDeConferenciaView>();
  readonly paginaAnterior = output<void>();
  readonly proximaPagina = output<void>();

  protected readonly ocupada = computed(() => this.carregando() || this.gravando());
  private readonly permissoes = inject(PermissoesService);
  protected readonly manter = computed(() =>
    this.permissoes.tem(PERMISSAO.configuracao.listasDeConferenciaManter),
  );
  protected readonly situacoes = SITUACOES;
  protected readonly filtrosAtivos = computed<readonly UiFiltroAtivo[]>(() => {
    const escolhida = SITUACOES.find((s) => s.value !== '' && s.value === this.filtroSituacao());
    return escolhida ? [{ nome: 'Situação', valor: escolhida.label }] : [];
  });
  /** A busca filtra a página carregada: havendo outras, a lista procurada pode estar nelas. */
  protected readonly haOutrasPaginas = computed(
    () => this.anterior() !== null || this.proximo() !== null,
  );
  protected readonly semResultado = computed(() => {
    return this.termoBusca().trim() !== '' && this.haOutrasPaginas()
      ? 'Nenhuma lista desta página atende à busca. Há listas em outras páginas.'
      : 'Não há lista de conferência com a busca e a situação escolhidas.';
  });
  private readonly foco = devolverFocoDaLista({
    gravando: this.gravando,
    carregando: this.carregando,
    sobreposicaoAberta: this.confirmando,
    atributoDaLinha: 'data-lista-id',
    idDoTitulo: 'cfg-listas-de-conferencia-titulo',
  });

  protected impedirSeOcupada(evento: Event): void {
    if (this.ocupada()) evento.preventDefault();
  }

  protected trocarSituacao(lista: ListaDeConferenciaView): void {
    this.foco.registrar({ acao: 'situacao', id: lista.id });
    this.mudarSituacao.emit(lista);
  }

  protected quantidadeDeItens({ itens }: ListaDeConferenciaView): string {
    return itens.length === 1 ? '1 item' : `${itens.length} itens`;
  }
}
