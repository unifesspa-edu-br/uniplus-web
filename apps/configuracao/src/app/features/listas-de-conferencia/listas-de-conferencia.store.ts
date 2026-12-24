import { HttpParams } from '@angular/common/http';
import {
  Injectable,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import {
  CursorPagina,
  ProblemI18nService,
  cursorToString,
  useApiResource,
  withVendorMime,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  CONFIGURACAO_BASE_PATH,
  type ListaDeConferenciaView,
} from '@uniplus/shared-data/configuracao';
import { navegacaoPorCursor, recuperarDeCursorObsoleto } from '../../shared/navegacao-por-cursor';

const ITENS_POR_PAGINA = 50;

/** Estado da listagem do cadastro: a situação escolhida, a busca e a paginação. */
@Injectable()
export class ListasDeConferenciaStore {
  private readonly basePath = inject(CONFIGURACAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);

  readonly termoBusca = signal('');
  /** `true`, `false` ou vazio, que traz as ativas e as desativadas. */
  readonly filtroSituacao = signal('');
  private readonly pagina = linkedSignal<string, CursorPagina | undefined>({
    source: this.filtroSituacao,
    computation: () => undefined,
  });
  private readonly lista = useApiResource<readonly ListaDeConferenciaView[]>(() => ({
    url: `${this.basePath}/api/configuracao/admin/listas-de-conferencia`,
    params: this.montarParametros(),
    context: withVendorMime('lista-de-conferencia', 1),
  }));
  private readonly navegacao = navegacaoPorCursor(this.lista, this.pagina);
  private readonly recuperandoDeCursorObsoleto = recuperarDeCursorObsoleto({
    problem: this.lista.problem,
    pagina: this.pagina,
    notificacoes: this.notifications,
  });

  readonly anterior = this.navegacao.anterior;
  readonly proximo = this.navegacao.proximo;
  readonly listasBuscadas = computed(() => {
    const termo = this.termoBusca().trim().toLocaleLowerCase('pt-BR');
    return this.navegacao
      .itens()
      .filter(
        ({ codigo, nome }) =>
          codigo.toLocaleLowerCase('pt-BR').includes(termo) ||
          nome.toLocaleLowerCase('pt-BR').includes(termo),
      );
  });
  /** Inclui o intervalo entre o cursor recusado e a nova leitura. */
  readonly carregando = computed(
    () => this.lista.isLoading() || this.recuperandoDeCursorObsoleto(),
  );
  readonly mensagemDeErro = computed<string | null>(() => {
    if (this.recuperandoDeCursorObsoleto()) return null;
    const problem = this.lista.problem();
    if (problem) return this.problemI18n.resolve(problem).title;
    return this.lista.error() ? this.problemI18n.semResposta().title : null;
  });

  constructor() {
    effect(() => {
      const problem = this.lista.problem();
      if (problem && problem.status >= 500) {
        const titulo = this.problemI18n.resolve(problem).title;
        untracked(() => this.notifications.errorFromProblem(problem, { title: titulo }));
      }
    });
  }

  recarregar(): boolean {
    return this.lista.reload();
  }

  proximaPagina(): void {
    this.navegacao.irParaProxima();
  }

  paginaAnterior(): void {
    this.navegacao.irParaAnterior();
  }

  private montarParametros(): HttpParams {
    const pagina = this.pagina();
    const situacao = this.filtroSituacao();
    const filtro = situacao === '' ? new HttpParams() : new HttpParams().set('ativo', situacao);
    return pagina === undefined
      ? filtro.set('limit', String(ITENS_POR_PAGINA))
      : filtro.set('cursor', cursorToString(pagina.cursor)).set('direction', pagina.direction);
  }
}
