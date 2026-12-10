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
  ResolucaoDeVinculo,
  cursorToString,
  comBusca,
  janelaDaPagina,
  paramsDosFiltros,
  resolverVinculo,
  useApiResource,
  withVendorMime,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  AprovacaoDaProtecaoDto,
  CONFIGURACAO_BASE_PATH,
  TipoDocumentoDto,
} from '@uniplus/shared-data/configuracao';
import {
  DEFAULT_PAGE_SIZE,
  type UiFilterChipOption,
  type UiFiltroAtivo,
} from '@uniplus/shared-ui/components';
import { buscaAposPausaNaDigitacao } from '../../shared/busca-apos-pausa-na-digitacao';
import { CatalogoCategoriasDocumento } from '../../shared/categorias-documento';
import {
  avisarRecomecoDaListagem,
  navegacaoPorCursor,
  recuperarDeCursorObsoleto,
} from '../../shared/navegacao-por-cursor';
import { AprovacaoDoCatalogo } from '../../shared/protecao-do-catalogo';

/** A situação da aprovação na linha: a lida, `ilegivel` quando a leitura falhou, `null` enquanto não chegou. */
export type SituacaoNaLinha = AprovacaoDaProtecaoDto | 'ilegivel' | null;

/** Um tipo de documento com o que a linha mostra além dele: a categoria resolvida e a situação. */
export interface LinhaDoTipoDocumento {
  readonly tipo: TipoDocumentoDto;
  readonly categoria: ResolucaoDeVinculo;
  readonly situacao: SituacaoNaLinha;
}

/**
 * Estado da leitura de tipos de documento: consulta, paginação, busca e filtro por categoria na API,
 * o detalhe aberto e os catálogos que rotulam a lista.
 */
@Injectable()
export class TiposDocumentoStore {
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly basePath = inject(CONFIGURACAO_BASE_PATH);
  readonly categorias = inject(CatalogoCategoriasDocumento);
  readonly aprovacao = inject(AprovacaoDoCatalogo);

  readonly termoBusca = signal('');
  readonly filtroCategoria = linkedSignal({
    source: () =>
      this.categorias.pendente() || this.categorias.comErro() ? null : this.categorias.porCodigo(),
    computation: (categorias, anterior): string => {
      const atual = anterior?.value ?? '';
      return categorias === null || categorias.has(atual) ? atual : '';
    },
  });
  readonly limite = signal<number>(DEFAULT_PAGE_SIZE);
  private readonly buscaAplicada = buscaAposPausaNaDigitacao(this.termoBusca);
  private readonly pagina = linkedSignal<string, CursorPagina | undefined>({
    source: () => JSON.stringify([this.buscaAplicada(), this.filtroCategoria(), this.limite()]),
    computation: () => undefined,
  });

  private readonly releituraPedida = signal(0);
  private readonly lista = useApiResource<readonly TipoDocumentoDto[]>(() => {
    this.releituraPedida();
    return {
      url: `${this.basePath}/api/configuracao/tipos-documento`,
      params: this.montarParams(),
      context: withVendorMime('tipo-documento', 1),
    };
  });

  private readonly navegacao = navegacaoPorCursor(this.lista, this.pagina);

  readonly tipos = this.navegacao.itens;
  readonly anterior = this.navegacao.anterior;
  readonly proximo = this.navegacao.proximo;

  readonly categoriaChips = computed<readonly UiFilterChipOption[]>(() => [
    { value: '', label: 'Todas' },
    ...this.categorias.opcoes().map((categoria) => ({
      value: categoria.codigo,
      label: categoria.nome,
    })),
  ]);

  readonly filtrosAtivos = computed<readonly UiFiltroAtivo[]>(() => {
    const categoria = this.filtroCategoria();
    if (categoria === '') return [];
    const chip = this.categoriaChips().find((c) => c.value === categoria);
    return [{ nome: 'Categoria', valor: chip?.label ?? categoria }];
  });

  readonly linhas = computed<readonly LinhaDoTipoDocumento[]>(() =>
    this.tipos().map((tipo) => ({
      tipo,
      categoria: this.categoriaDoTipo(tipo.categoria),
      situacao: this.situacaoDe(tipo.id),
    })),
  );

  readonly temFiltro = computed(
    () => this.buscaAplicada().length > 0 || this.filtroCategoria() !== '',
  );

  private readonly recuperandoDeCursorObsoleto = recuperarDeCursorObsoleto({
    problem: this.lista.problem,
    pagina: this.pagina,
    notificacoes: this.notifications,
  });

  private readonly paginaComCursorVeioVazia = computed(() => {
    const resposta = this.lista.value();
    return (
      this.pagina() !== undefined &&
      this.lista.status() === 'resolved' &&
      resposta?.ok === true &&
      resposta.data.length === 0
    );
  });

  /** Inclui o intervalo entre o cursor recusado ou a página vazia e a nova leitura. */
  readonly carregando = computed(
    () =>
      this.lista.isLoading() ||
      this.recuperandoDeCursorObsoleto() ||
      this.paginaComCursorVeioVazia(),
  );

  readonly mensagemDeErro = computed<string | null>(() => {
    if (this.recuperandoDeCursorObsoleto()) {
      return null;
    }
    const problem = this.lista.problem();
    if (problem) return this.problemI18n.resolve(problem).title;
    return this.lista.error() ? this.problemI18n.semResposta().title : null;
  });

  readonly detalheAberto = signal(false);
  private readonly detalheId = signal<string | null>(null);
  /**
   * O tipo aberto no detalhe, atualizado a cada releitura. Quando a lista filtrada deixa de
   * trazê-lo, o painel mantém o último registro visto, para não ficar sem conteúdo nem ações.
   */
  readonly detalhe = linkedSignal({
    source: () => ({ id: this.detalheId(), tipos: this.tipos() }),
    computation: ({ id, tipos }, anterior): TipoDocumentoDto | null =>
      tipos.find((tipo) => tipo.id === id) ?? (anterior?.value?.id === id ? anterior.value : null),
  });
  readonly categoriaDoDetalhe = computed(() => {
    const tipo = this.detalhe();
    return tipo === null ? null : this.categoriaDoTipo(tipo.categoria);
  });
  readonly situacaoDoDetalhe = computed(() => {
    const tipo = this.detalhe();
    return tipo === null ? null : this.aprovacao.aprovacaoDe(tipo.id);
  });

  constructor() {
    // O catálogo é do injector raiz: a primeira tela do cadastro que o pedir paga a requisição.
    this.categorias.garantirCarregado();
    this.aprovacao.carregar();
    effect(() => this.recomecarSePaginaVazia());
    effect(() => {
      const problem = this.lista.problem();
      if (problem && problem.status >= 500) {
        const titulo = this.problemI18n.resolve(problem).title;
        untracked(() => this.notifications.errorFromProblem(problem, { title: titulo }));
      }
    });
  }

  private recomecarSePaginaVazia(): void {
    if (this.paginaComCursorVeioVazia()) {
      this.pagina.set(undefined);
      untracked(() =>
        avisarRecomecoDaListagem(this.notifications, 'A página consultada ficou sem itens.'),
      );
    }
  }

  abrirDetalhe(tipo: TipoDocumentoDto): void {
    this.detalheId.set(tipo.id);
    this.detalheAberto.set(true);
  }

  limparFiltros(): void {
    this.termoBusca.set('');
    this.filtroCategoria.set('');
  }

  proximaPagina(): void {
    this.navegacao.irParaProxima();
  }

  paginaAnterior(): void {
    this.navegacao.irParaAnterior();
  }

  aoTrocarLimite(valor: number | null): void {
    if (valor !== null && valor !== this.limite()) this.limite.set(valor);
  }

  tentarNovamente(): void {
    if (!this.carregando()) this.recarregarPaginaAtual();
  }

  /** Volta à primeira página, para a lista refletir o que acabou de ser gravado. */
  recarregar(): void {
    if (this.pagina() === undefined) {
      this.recarregarPaginaAtual();
    } else {
      this.pagina.set(undefined);
    }
  }

  /** Pede outra consulta mesmo com uma em curso, que pode ter partido antes do que foi gravado. */
  recarregarPaginaAtual(): void {
    this.releituraPedida.update((valor) => valor + 1);
  }

  /**
   * O que a coluna exibe: distingue carregando, catálogo recusado e código fora do cadastro, em
   * vez de devolver o token em caixa alta, que pareceria dado legítimo.
   */
  private categoriaDoTipo(codigo: string): ResolucaoDeVinculo {
    return resolverVinculo(
      this.categorias,
      this.categorias.porCodigo().get(codigo),
      (categoria) => categoria.nome,
    );
  }

  private situacaoDe(id: string): SituacaoNaLinha {
    const situacao = this.aprovacao.aprovacaoDe(id);
    if (situacao !== null) return situacao;
    return this.aprovacao.comErro() ? 'ilegivel' : null;
  }

  private montarParams(): HttpParams {
    const pagina = this.pagina();
    const categoria = this.filtroCategoria() || undefined;
    return janelaDaPagina(comBusca(paramsDosFiltros({ categoria }), this.buscaAplicada()), {
      cursor: pagina ? cursorToString(pagina.cursor) : undefined,
      direction: pagina?.direction,
      limit: this.limite(),
    });
  }
}
