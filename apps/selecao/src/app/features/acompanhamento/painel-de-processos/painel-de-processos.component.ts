import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
} from '@angular/core';

import {
  DEFAULT_PAGE_SIZE_OPTIONS,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  ListFooterComponent,
  PageHeaderComponent,
  SpinnerComponent,
  acompanharLeitura,
  type LeituraAcompanhada,
} from '@uniplus/shared-ui/components';

/** Itens por página iniciais do painel; o operador troca pelo seletor do rodapé. */
export const TAMANHO_INICIAL_DO_PAINEL = 50;
const ID_DA_ESPERA = 'sel-painel-espera';

/** Processo como o painel o apresenta: só identificador e nome. */
export interface ProcessoDoPainel {
  readonly id: string;
  readonly nome: string;
}

/**
 * Falha da consulta. `inicial` não deixa nada válido em tela; `navegacao`
 * aconteceu ao trocar de página e preserva a última página válida.
 */
export type FalhaDoPainel = 'inicial' | 'navegacao';

/** Condições em que a lista não pode ser mostrada, nem a paginação. */
export type RestricaoDoPainel = 'cursor-invalido' | 'cursor-expirado' | 'acesso-negado';

const MENSAGENS_DA_FALHA: Readonly<Record<FalhaDoPainel, string>> = {
  inicial: 'A lista de processos seletivos não foi carregada.',
  navegacao: 'Os processos abaixo são os da última página carregada.',
};

/**
 * Apresentação do painel de processos seletivos (ADR-0017): recebe dados e estados de quem faz a
 * consulta e comunica as ações por outputs. Não consulta HTTP, não interpreta permissões nem
 * manipula cursores. Não apresenta total global, que a paginação por cursor não conhece.
 */
@Component({
  selector: 'sel-painel-de-processos',
  standalone: true,
  imports: [
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    ListFooterComponent,
    PageHeaderComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './painel-de-processos.component.css',
  template: `
    <ui-page-header heading="Painel de processos seletivos" />

    <div class="painel__corpo">
      @if (restricao() === 'acesso-negado') {
        <ui-empty-state
          variant="error"
          heading="Acesso negado"
          description="Você não tem permissão para acompanhar os processos seletivos."
        />
      } @else {
        <p class="painel__espera" role="status" [id]="ID_DA_ESPERA">
          @if (carregando()) {
            <ui-spinner spinnerSize="sm" [decorativo]="true" />
            Carregando processos seletivos…
          }
        </p>

        @if (recuperacaoDoCursor.visivel()) {
          <ui-empty-state
            heading="A lista precisa ser atualizada"
            [description]="recuperacaoDoCursor.mensagem()"
          >
            <button
              type="button"
              class="btn btn--primary"
              data-acao="atualizar-lista"
              [attr.aria-disabled]="carregando() ? 'true' : null"
              [attr.aria-describedby]="carregando() ? ID_DA_ESPERA : null"
              (click)="recuperacaoDoCursor.tentar()"
            >
              Atualizar lista
            </button>
          </ui-empty-state>
        } @else if (leituraInicial.visivel()) {
          <ui-falha-de-leitura
            titulo="Não foi possível carregar os processos seletivos"
            [leitura]="leituraInicial"
          />
        } @else if (!aguardandoPrimeiraConsulta()) {
          <ui-falha-de-leitura
            titulo="Não foi possível carregar a outra página"
            variante="warning"
            [leitura]="leituraDeNavegacao"
          />

          @if (processos().length > 0) {
            <ul
              class="painel__cartoes"
              aria-label="Processos seletivos"
              [attr.aria-busy]="carregando() ? 'true' : null"
            >
              @for (processo of processos(); track processo.id) {
                <li class="card painel__cartao">
                  <h2 class="card__title painel__nome">{{ processo.nome }}</h2>
                  <div class="card__footer">
                    <button
                      type="button"
                      class="btn btn--secondary btn--sm"
                      [attr.aria-label]="'Abrir acompanhamento de ' + processo.nome"
                      [attr.aria-disabled]="carregando() ? 'true' : null"
                      [attr.aria-describedby]="carregando() ? ID_DA_ESPERA : null"
                      (click)="aoAbrir(processo.id)"
                    >
                      Abrir acompanhamento
                    </button>
                  </div>
                </li>
              }
            </ul>
          } @else if (!leituraDeNavegacao.visivel()) {
            <ui-empty-state heading="Nenhum processo seletivo encontrado" />
          }

          <ui-list-footer
            navigationLabel="Paginação de processos seletivos"
            [pageSizeOptions]="opcoesDeTamanho"
            [pageSize]="tamanhoDePagina()"
            (pageSizeChange)="aoTrocarTamanho($event)"
            [hasRows]="processos().length > 0"
            [hasPrevious]="temAnterior()"
            [hasNext]="temProxima()"
            [isDisabled]="carregando()"
            [descritoPor]="carregando() ? ID_DA_ESPERA : null"
            (previous)="paginaAnterior.emit()"
            (next)="proximaPagina.emit()"
          />
        }
      }
    </div>
  `,
  host: { class: 'painel' },
})
export class PainelDeProcessosComponent {
  protected readonly ID_DA_ESPERA = ID_DA_ESPERA;
  /** Itens da página, na ordem em que o consultante os entregou. */
  readonly processos = input<readonly ProcessoDoPainel[]>([]);
  readonly carregando = input<boolean>(false);
  readonly falha = input<FalhaDoPainel | null>(null);
  readonly restricao = input<RestricaoDoPainel | null>(null);
  readonly tamanhoDePagina = input<number>(TAMANHO_INICIAL_DO_PAINEL);
  readonly temAnterior = input<boolean>(false);
  readonly temProxima = input<boolean>(false);

  /** Identificador do processo escolhido. */
  readonly abrir = output<string>();
  readonly paginaAnterior = output<void>();
  readonly proximaPagina = output<void>();
  readonly tamanhoDePaginaChange = output<number>();
  readonly tentarNovamente = output<void>();
  readonly atualizarLista = output<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly tituloDoPainel = () => this.host.nativeElement.querySelector('h1');
  private readonly leituraRecusada = computed(() => this.restricao() !== null);

  protected readonly recuperacaoDoCursor = acompanharLeitura({
    falha: computed(() => {
      switch (this.restricao()) {
        case 'cursor-expirado':
          return 'O tempo desta consulta expirou. Atualize a lista para voltar ao início.';
        case 'cursor-invalido':
          return 'Esta página não pode ser consultada. Atualize a lista para voltar ao início.';
        default:
          return null;
      }
    }),
    pendente: this.carregando,
    recarregar: () => this.atualizarLista.emit(),
    destino: this.tituloDoPainel,
    recusada: computed(() => this.leituraRecusada() || this.falha() !== null),
  });

  /**
   * Uma leitura por tipo de falha: cada aviso fica na tela até o desfecho da nova tentativa, ainda
   * que quem consulta apague a falha ao recomeçar, e o foco volta ao título quando ela dá certo.
   */
  protected readonly leituraInicial = this.acompanharFalha('inicial');
  protected readonly leituraDeNavegacao = this.acompanharFalha('navegacao');

  protected readonly opcoesDeTamanho = DEFAULT_PAGE_SIZE_OPTIONS;

  /** Espera inicial: sem nada para mostrar ainda, "vazio" seria resultado antecipado. */
  protected readonly aguardandoPrimeiraConsulta = computed(
    () => this.carregando() && this.processos().length === 0,
  );

  private acompanharFalha(tipo: FalhaDoPainel): LeituraAcompanhada {
    return acompanharLeitura({
      falha: computed(() => (this.falha() === tipo ? MENSAGENS_DA_FALHA[tipo] : null)),
      pendente: this.carregando,
      recarregar: () => this.tentarNovamente.emit(),
      destino: this.tituloDoPainel,
      recusada: this.leituraRecusada,
    });
  }

  /** Durante a recarga substitutiva os cartões da página sendo trocada ficam indisponíveis (ADR-0026). */
  protected aoAbrir(id: string): void {
    if (!this.carregando()) {
      this.abrir.emit(id);
    }
  }

  protected aoTrocarTamanho(valor: number | null): void {
    if (valor !== null && valor !== this.tamanhoDePagina() && !this.carregando()) {
      this.tamanhoDePaginaChange.emit(valor);
    }
  }
}
