import { HttpParams } from '@angular/common/http';
import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import {
  API_MAX_PAGE_SIZE,
  CursorPagina,
  ProblemI18nService,
  cursorToString,
  lookupCompleto,
  useApiResource,
  withVendorMime,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  CONFIGURACAO_BASE_PATH,
  dadoComOperadores,
  DadoDoCatalogoDto,
  ModalidadeDto,
  ModalidadesApi,
} from '@uniplus/shared-data/configuracao';
import { navegacaoPorCursor, recuperarDeCursorObsoleto } from '../../shared/navegacao-por-cursor';
import { recusaDe } from '../../shared/recusa-da-leitura';

const PAGE_SIZE = 50;

@Injectable()
export class ModalidadesStore {
  private readonly basePath = inject(CONFIGURACAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly api = inject(ModalidadesApi);
  private readonly pagina = signal<CursorPagina | undefined>(undefined);
  private readonly lista = useApiResource<readonly ModalidadeDto[]>(() => ({
    url: `${this.basePath}/api/configuracao/modalidades`,
    params: this.montarParams(),
    context: withVendorMime('modalidade', 1),
  }));
  private readonly navegacao = navegacaoPorCursor(this.lista, this.pagina);
  /**
   * O catálogo inteiro, lido à parte da página: nomes, "Referenciada por", pré-bloqueio de
   * remoção, busca e filtro de natureza resolvem por qualquer modalidade, não só pelas da página.
   */
  readonly todasAsModalidades = lookupCompleto(
    (cursor) => this.api.listar({ cursor, direction: 'next', limit: API_MAX_PAGE_SIZE }),
    inject(DestroyRef),
  );
  readonly catalogo = useApiResource<readonly DadoDoCatalogoDto[]>(() => ({
    url: `${this.basePath}/api/configuracao/dados-candidato`,
    context: withVendorMime('dado-candidato', 1),
  }));
  /** Os dados com os operadores; `null` enquanto o catálogo não foi lido. */
  readonly dados = computed(() => this.catalogo.data()?.map(dadoComOperadores) ?? null);
  /** Os dados recusados em definitivo: repetir a leitura não muda a resposta. */
  readonly recusaDosDados = computed(() => {
    const problem = this.catalogo.problem();
    return recusaDe(problem, problem ? this.problemI18n.resolve(problem).title : '');
  });
  /** A falha dos dados que uma nova tentativa pode resolver; a coluna "Quem concorre" depende deles. */
  readonly falhaDosDados = computed(() => {
    if (this.recusaDosDados() !== null) return null;
    const problem = this.catalogo.problem();
    return problem
      ? this.problemI18n.resolve(problem).title
      : this.catalogo.error()
        ? this.problemI18n.semResposta().title
        : null;
  });
  readonly modalidades = this.navegacao.itens;
  private readonly recuperandoDeCursorObsoleto = recuperarDeCursorObsoleto({
    problem: this.lista.problem,
    pagina: this.pagina,
    notificacoes: this.notifications,
  });
  /** Inclui o intervalo entre o cursor recusado e a nova leitura. */
  readonly carregando = computed(
    () => this.lista.isLoading() || this.recuperandoDeCursorObsoleto(),
  );
  readonly anterior = this.navegacao.anterior;
  readonly proximo = this.navegacao.proximo;
  readonly mensagemDeErro = computed(() => {
    if (this.recuperandoDeCursorObsoleto()) return null;
    const problem = this.lista.problem();
    return problem
      ? this.problemI18n.resolve(problem).title
      : this.lista.error()
        ? this.problemI18n.semResposta().title
        : null;
  });

  constructor() {
    effect(() => {
      const problem = this.lista.problem();
      if (problem && problem.status >= 500) {
        const title = this.problemI18n.resolve(problem).title;
        untracked(() => this.notifications.errorFromProblem(problem, { title }));
      }
    });
    this.todasAsModalidades.recarregar();
  }

  proximaPagina(): void {
    this.navegacao.irParaProxima();
  }
  paginaAnterior(): void {
    this.navegacao.irParaAnterior();
  }
  tentarNovamente(): void {
    if (!this.carregando()) this.lista.reload();
  }
  /** Volta à primeira página e lê o catálogo de novo, para a tela refletir o que foi gravado. */
  recarregar(): void {
    this.todasAsModalidades.recarregar();
    if (this.pagina() === undefined) this.lista.reload();
    else this.pagina.set(undefined);
  }
  private montarParams(): HttpParams {
    const pagina = this.pagina();
    return pagina === undefined
      ? new HttpParams().set('limit', String(PAGE_SIZE))
      : new HttpParams()
          .set('cursor', cursorToString(pagina.cursor))
          .set('direction', pagina.direction);
  }
}
