import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  paginaDoProblema,
  ProblemI18nService,
  type ApiResult,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import {
  ProcessosSeletivosApi,
  ProcessoSeletivoResumoDto,
  SituacaoDoProcessoSeletivoCodigo,
} from '@uniplus/shared-data/selecao';
import {
  acompanharLeitura,
  DEFAULT_PAGE_SIZE_OPTIONS,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  IconButtonComponent,
  IndicadorDaLeituraDirective,
  ListFooterComponent,
  LinkDetalhesDoErroComponent,
  SpinnerComponent,
  TagComponent,
  type UiTagVariant,
} from '@uniplus/shared-ui/components';
import { comPontoFinal } from '@uniplus/shared-utils';
import { DateBrPipe } from '@uniplus/shared-ui/pipes';

import { PERMISSOES_DAS_PUBLICACOES_DO_PROCESSO } from '../../acesso/permissoes-das-telas';
import { chaveDaRecusa } from './chave-da-recusa';
import { ImportacaoDeDocumentoComponent } from './importacao-de-documento/importacao-de-documento.component';
import { PaginacaoPorCursor } from './paginacao-por-cursor';
import { RascunhosImportadosComponent } from './rascunhos-importados.component';

const STATUS_VARIANTE: Record<SituacaoDoProcessoSeletivoCodigo, UiTagVariant> = {
  [SituacaoDoProcessoSeletivoCodigo.RASCUNHO]: 'warning',
  [SituacaoDoProcessoSeletivoCodigo.PUBLICADO]: 'success',
  [SituacaoDoProcessoSeletivoCodigo.ENCERRADO]: 'neutral',
  [SituacaoDoProcessoSeletivoCodigo.CANCELADO]: 'danger',
};

/**
 * Listagem administrativa dos Processos Seletivos.
 *
 * A leitura passa pelo client tipado `ProcessosSeletivosApi` — a página não
 * monta URL nem injeta `HttpClient` (ADR-0017, coberto pelo fitness test
 * `no-direct-http-in-pages`). A navegação é Anterior/Próximo por cursor opaco
 * do header `Link`, com as invariantes de erro da ADR-0026.
 *
 * Só apresenta o que `ProcessoSeletivoResumoDto` devolve. Inscritos, prazo e
 * progresso por dimensão não têm endpoint e por isso não aparecem — nem como
 * total agregado, que exigiria varrer a coleção inteira a cada abertura.
 */
@Component({
  selector: 'sel-processos-seletivos-lista',
  standalone: true,
  imports: [
    RouterLink,
    RascunhosImportadosComponent,
    ImportacaoDeDocumentoComponent,
    IconButtonComponent,
    DateBrPipe,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    ListFooterComponent,
    LinkDetalhesDoErroComponent,
    SpinnerComponent,
    TagComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './processos-seletivos-lista.page.css',
  template: `
    <div class="page-header">
      <div class="page-header__content">
        <h1 class="page-header__title">Processos Seletivos</h1>
        <p class="page-header__desc">Processos seletivos cadastrados no sistema.</p>
      </div>

      @if (podeConfigurarProcesso()) {
        <a class="btn btn--primary" routerLink="/processo-seletivo/novo">
          <i class="pi pi-plus" aria-hidden="true"></i>
          Novo Processo
        </a>
      }
    </div>

    @if (podeConfigurarProcesso()) {
      <sel-importacao-de-documento />
    }

    <ui-falha-de-leitura
      [titulo]="
        falhaDasDuas()
          ? 'Não foi possível carregar os processos seletivos e os processos importados'
          : 'Não foi possível carregar os processos seletivos'
      "
      [leitura]="leitura"
    />

    @if (falhaDasDuas(); as falha) {
      @if (paginaDoProblema(falha); as pagina) {
        <ui-link-detalhes-do-erro [pagina]="pagina" />
      }
    }
    <sel-rascunhos-importados [falhaJaAvisada]="falhaDasDuas()" />

    <section class="panel" aria-labelledby="sel-processos-seletivos-title">
      <div class="panel-head">
        <div class="panel-head__title">
          <h2 id="sel-processos-seletivos-title" tabindex="-1">Processos Seletivos</h2>

          <span class="list-count" aria-label="Processos seletivos nesta página">
            {{ processos().length }}
          </span>

          @if (loading()) {
            <span class="list-state__loading" [uiIndicadorDaLeitura]="leitura">
              <ui-spinner spinnerSize="sm" [decorativo]="true" />
              Carregando
            </span>
          }
        </div>
      </div>

      <div [attr.aria-busy]="loading() ? 'true' : null">
        @if (processos().length > 0) {
          <div class="table-responsive">
            <table>
              <caption class="sr-only">
                Processos seletivos, com tipo, situação e data de criação
              </caption>
              <thead>
                <tr>
                  <th scope="col">Processo</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">Status</th>
                  <th scope="col">Data de criação</th>
                  <th scope="col"><span class="sr-only">Ações</span></th>
                </tr>
              </thead>

              <tbody>
                @for (processo of processos(); track processo.id) {
                  <tr>
                    <td data-label="Processo">
                      @if (podeConfigurarProcesso()) {
                        <div class="table-responsive__primary">
                          <a [routerLink]="['/processo-seletivo', processo.id]">
                            {{ processo.nome }}
                          </a>
                        </div>
                      } @else {
                        <div>{{ processo.nome }}</div>
                      }
                    </td>

                    <td data-label="Tipo">
                      <div>{{ processo.tipoProcesso.nome }}</div>
                    </td>

                    <td data-label="Status">
                      <ui-tag [variant]="statusVariante(processo.situacao.codigo)">
                        {{ processo.situacao.rotulo }}
                      </ui-tag>
                    </td>

                    <td data-label="Data de criação">
                      {{ processo.criadoEm | dateBr: 'datetime' }}
                    </td>

                    <td class="table-responsive__actions" data-label="Ações">
                      @if (podeConfigurarProcesso()) {
                        <ui-icon-button
                          icon="pi-folder-open"
                          [accessibleName]="'Abrir ' + processo.nome"
                          tooltip="Abrir processo seletivo"
                          [link]="['/processo-seletivo', processo.id]"
                        />
                      }
                      @if (foiPublicado(processo.situacao.codigo) && podeVerPublicacoes()) {
                        <ui-icon-button
                          icon="pi-file"
                          [accessibleName]="'Publicações de ' + processo.nome"
                          tooltip="Publicações do processo"
                          [link]="['/processo-seletivo', processo.id, 'publicacoes']"
                        />
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else if (!loading() && !erro()) {
          <ui-empty-state
            heading="Nenhum processo seletivo cadastrado"
            description="Cadastre um processo seletivo para iniciar sua configuração."
          >
            @if (podeConfigurarProcesso()) {
              <a class="btn btn--primary" routerLink="/processo-seletivo/novo">Novo Processo</a>
            }
          </ui-empty-state>
        }
      </div>

      <ui-list-footer
        navigationLabel="Paginação de processos seletivos"
        [pageSizeOptions]="opcoesLimite"
        [pageSize]="limite()"
        (pageSizeChange)="aoTrocarLimite($event)"
        [hasRows]="processos().length > 0"
        [hasPrevious]="prevCursor() !== null"
        [hasNext]="nextCursor() !== null"
        [isDisabled]="loading()"
        (previous)="paginaAnterior()"
        (next)="proximaPagina()"
      />
    </section>
  `,
})
export class ProcessosSeletivosListaPage {
  private readonly api = inject(ProcessosSeletivosApi);
  private readonly permissoes = inject(PermissoesService);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly rascunhos = viewChild(RascunhosImportadosComponent);
  protected readonly paginaDoProblema = paginaDoProblema;
  private readonly destroyRef = inject(DestroyRef);

  private readonly paginacao = new PaginacaoPorCursor();
  private readonly pagina = this.paginacao.pagina;
  private readonly itens = signal<readonly ProcessoSeletivoResumoDto[]>([]);
  protected readonly limite = this.paginacao.limite;
  protected readonly opcoesLimite = DEFAULT_PAGE_SIZE_OPTIONS;
  protected readonly loading = signal(false);
  private readonly falha = signal<ProblemDetails | null>(null);
  protected readonly falhaDasDuas = computed(() => {
    const falha = this.falha();
    const outra = this.rascunhos()?.falhaAtualDaLista();
    return falha && outra && !falha.errors?.length && chaveDaRecusa(falha) === chaveDaRecusa(outra)
      ? falha
      : null;
  });
  protected readonly erro = computed(() => {
    const falha = this.falha();
    return falha ? this.mensagemDa(falha) : null;
  });

  protected readonly leitura = acompanharLeitura({
    falha: this.erro,
    pendente: computed(
      () => this.loading() || (this.falhaDasDuas() !== null && !!this.rascunhos()?.carregando()),
    ),
    recarregar: () => this.tentarNovamente(),
    destino: () => document.getElementById('sel-processos-seletivos-title'),
  });

  protected readonly processos = this.itens.asReadonly();
  protected readonly prevCursor = this.paginacao.anterior;
  protected readonly nextCursor = this.paginacao.proximo;

  /**
   * As ações que configuram o processo (novo, abrir) só aparecem para
   * quem as rotas admitem — sem isso, a pessoa clicaria para cair em `/acesso-negado`.
   */
  protected readonly podeConfigurarProcesso = computed(() =>
    this.permissoes.tem(PERMISSAO.selecao.processosConfigurar),
  );

  protected readonly podeVerPublicacoes = computed(() =>
    PERMISSOES_DAS_PUBLICACOES_DO_PROCESSO.some((codigo) => this.permissoes.tem(codigo)),
  );

  constructor() {
    this.carregarPagina();
  }

  private carregarPagina(): void {
    const pagina = this.pagina();
    this.loading.set(true);
    this.api
      .listar(this.paginacao.consulta())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => {
        this.receberPagina(resultado, pagina === undefined);
      });
  }

  private receberPagina(
    resultado: ApiResult<readonly ProcessoSeletivoResumoDto[]>,
    primeiraPagina: boolean,
  ): void {
    this.loading.set(false);
    if (!resultado.ok) {
      this.falha.set(resultado.problem);
      if (primeiraPagina) {
        this.itens.set([]);
        this.paginacao.atualizar(null);
      }
      return;
    }
    this.atualizarPagina(resultado.data, resultado.headers?.get('Link') ?? null);
  }

  private atualizarPagina(itens: readonly ProcessoSeletivoResumoDto[], link: string | null): void {
    this.falha.set(null);
    this.itens.set(itens);
    this.paginacao.atualizar(link);
  }

  private mensagemDa(falha: ProblemDetails): string {
    const causas = (falha.errors ?? []).map((causa) => causa.message);
    const frases = [this.problemI18n.resolve(falha).title, falha.detail, ...causas];
    const lidas = frases.filter((frase): frase is string => !!frase).map(comPontoFinal);
    return [...lidas, `Código: ${falha.code}`].join(' ');
  }

  protected proximaPagina(): void {
    if (!this.loading() && this.paginacao.avancar()) this.carregarPagina();
  }

  protected paginaAnterior(): void {
    if (!this.loading() && this.paginacao.voltar()) this.carregarPagina();
  }

  protected aoTrocarLimite(valor: number | null): void {
    if (!this.loading() && this.paginacao.trocarLimite(valor)) this.carregarPagina();
  }

  protected tentarNovamente(): boolean {
    if (this.loading()) return false;
    const rascunhos = this.falhaDasDuas() ? this.rascunhos() : undefined;
    this.carregarPagina();
    rascunhos?.tentarNovamente();
    return true;
  }

  /**
   * Antes da publicação o processo não tem página pública nem edital divulgado: não há o que
   * listar de publicado.
   */
  protected foiPublicado(status: SituacaoDoProcessoSeletivoCodigo): boolean {
    return status !== SituacaoDoProcessoSeletivoCodigo.RASCUNHO;
  }

  protected statusVariante(status: SituacaoDoProcessoSeletivoCodigo): UiTagVariant {
    return Object.hasOwn(STATUS_VARIANTE, status) ? STATUS_VARIANTE[status] : 'neutral';
  }
}
