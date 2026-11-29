import {
  DestroyRef,
  Injectable,
  Signal,
  WritableSignal,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  acompanharCatalogo,
  destinoAcessivel,
  type CatalogoAcompanhado,
} from '@uniplus/shared-ui/components';
import { Observable, tap } from 'rxjs';
import {
  API_MAX_PAGE_SIZE,
  ApiResult,
  Cursor,
  LookupCompleto,
  ProblemI18nService,
  ResolucaoDeVinculo,
  descreverVinculo,
  lookupCompleto,
  resolverVinculo,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { CursosApi, LocaisOfertaApi, OfertaCursoDto } from '@uniplus/shared-data/configuracao';
import { UnidadesApi } from '@uniplus/shared-data/organizacao';
import { rotuloDoTipo } from '../unidades/tipos-de-unidade';
import {
  rotularCidadeETipo,
  rotularCursoCompleto,
  rotularCursoNaListagem,
  rotularGrauENivel,
  rotularLocalOferta,
  rotularUnidade,
} from './rotulos-da-oferta';

export const ID_DO_TITULO_DA_LISTA = 'cfg-ofertas-list-title';

export type ChaveDoVinculo = 'curso' | 'local' | 'unidade';

/**
 * Catálogo de chave estrangeira com a falha que a tela mostra e a nova tentativa. A mesma
 * `leitura` alimenta o aviso da listagem e o do campo do formulário; o foco, se perdido, vai ao
 * campo aberto ou ao título da lista.
 */
export interface LeituraDoVinculo<T> extends LookupCompleto<T> {
  readonly leitura: CatalogoAcompanhado;
}

export interface VinculosEscolhidos {
  readonly cursoId: string;
  readonly localOfertaId: string;
  readonly unidadeOfertanteOrigemId: string;
}

export interface OpcaoDeVinculo {
  readonly valor: string;
  readonly rotulo: string;
}

/** O que o select de um vínculo precisa saber do catálogo. */
export interface CatalogoDoFormulario {
  readonly opcoes: readonly OpcaoDeVinculo[];
  readonly leitura: CatalogoAcompanhado;
  /** Descrição do item escolhido, abaixo do select. */
  readonly contexto: string | null;
}

export interface VinculosDoFormulario {
  readonly curso: CatalogoDoFormulario;
  readonly local: CatalogoDoFormulario;
  readonly unidade: CatalogoDoFormulario;
  /** Texto dos três vínculos, somente leitura, na edição. */
  readonly edicao: { readonly curso: string; readonly local: string; readonly unidade: string };
}

/**
 * Leitura dos catálogos a que a oferta se liga: Curso e Local de oferta resolvem os rótulos da
 * listagem e ficam sempre carregados; a Unidade (cross-módulo, ADR-0056) só alimenta o select de
 * criação, então é lida na primeira abertura. Percorrem todas as páginas por cursor: um select de
 * chave estrangeira não pode esconder opções.
 */
@Injectable()
export class VinculosDaOferta {
  private readonly cursosApi = inject(CursosApi);
  private readonly locaisApi = inject(LocaisOfertaApi);
  private readonly unidadesApi = inject(UnidadesApi);
  private readonly notifications = inject(NotificationService);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly destroyRef = inject(DestroyRef);
  private unidadesPedidas = false;

  readonly cursos = this.ler(
    (cursor) => this.cursosApi.listar({ cursor, direction: 'next', limit: API_MAX_PAGE_SIZE }),
    'cfg-oferta-curso-id',
    'cursos',
  );
  readonly locais = this.ler(
    (cursor) => this.locaisApi.listar({ cursor, direction: 'next', limit: API_MAX_PAGE_SIZE }),
    'cfg-oferta-local-id',
    'locais de oferta',
  );
  readonly unidades = this.ler(
    (cursor) => this.unidadesApi.listar({ cursor, direction: 'next', limit: API_MAX_PAGE_SIZE }),
    'cfg-oferta-unidade-id',
    'unidades',
  );

  private readonly cursosPorId = computed(
    () => new Map(this.cursos.opcoes().map((curso) => [curso.id, curso] as const)),
  );
  private readonly locaisPorId = computed(
    () => new Map(this.locais.opcoes().map((local) => [local.id, local] as const)),
  );
  private readonly unidadesPorId = computed(
    () => new Map(this.unidades.opcoes().map((unidade) => [unidade.id, unidade] as const)),
  );

  /** Só os catálogos que a listagem precisa resolver: a unidade ofertante já vem congelada na oferta. */
  readonly leiturasDaListagem: readonly CatalogoAcompanhado[] = [
    this.cursos.leitura,
    this.locais.leitura,
  ];

  constructor() {
    this.cursos.recarregar();
    this.locais.recarregar();
  }

  /** Lê as unidades na primeira abertura do formulário de criação; as demais reaproveitam a lista. */
  carregarUnidades(): void {
    if (!this.unidadesPedidas) {
      this.unidadesPedidas = true;
      this.unidades.recarregar();
    }
  }

  /** Estado da resolução do curso da linha: carregando, catálogo recusado ou id fora do catálogo. */
  cursoDaOferta(cursoId: string): ResolucaoDeVinculo {
    return resolverVinculo(this.cursos, this.cursosPorId().get(cursoId), rotularCursoNaListagem);
  }

  localDaOferta(localOfertaId: string): ResolucaoDeVinculo {
    return resolverVinculo(this.locais, this.locaisPorId().get(localOfertaId), rotularLocalOferta);
  }

  grauDoCurso(cursoId: string): string {
    return this.cursosPorId().get(cursoId)?.grau?.trim() || '—';
  }

  /** O curso fora da linha, onde as outras colunas não o situam: o código vem junto do nome. */
  rotuloCompletoDoCurso(cursoId: string): string {
    return descreverVinculo(
      resolverVinculo(this.cursos, this.cursosPorId().get(cursoId), rotularCursoCompleto),
    );
  }

  rotuloDoLocal(localOfertaId: string): string {
    return descreverVinculo(this.localDaOferta(localOfertaId));
  }

  /** Os catálogos como o formulário os mostra, para o que o operador escolheu até agora. */
  doFormulario(
    escolhidos: Signal<VinculosEscolhidos>,
    oferta: Signal<OfertaCursoDto | null>,
  ): Signal<VinculosDoFormulario> {
    return computed(() => this.montarFormulario(escolhidos(), oferta()));
  }

  private montarFormulario(escolhidos: VinculosEscolhidos, oferta: OfertaCursoDto | null) {
    const { cursoId, localOfertaId, unidadeOfertanteOrigemId } = escolhidos;
    const curso = this.cursosPorId().get(cursoId);
    const contextoDoCurso = curso ? rotularGrauENivel(curso) : null;
    return {
      curso: this.catalogo(this.cursos, rotularCursoCompleto, contextoDoCurso),
      local: this.catalogoDeLocais(localOfertaId),
      unidade: this.catalogoDeUnidades(unidadeOfertanteOrigemId),
      edicao: this.paraEdicao(cursoId, localOfertaId, contextoDoCurso, oferta),
    };
  }

  private catalogoDeLocais(id: string): CatalogoDoFormulario {
    const local = this.locaisPorId().get(id);
    return this.catalogo(this.locais, rotularLocalOferta, local ? rotularCidadeETipo(local) : null);
  }

  private catalogoDeUnidades(id: string): CatalogoDoFormulario {
    const unidade = this.unidadesPorId().get(id);
    const tipo = unidade?.tipo == null ? '—' : rotuloDoTipo(unidade.tipo);
    const contexto = unidade ? rotularUnidade({ ...unidade, tipo }) : null;
    return this.catalogo(this.unidades, (item) => `${item.sigla} — ${item.nome}`, contexto);
  }

  private paraEdicao(
    cursoId: string,
    localOfertaId: string,
    contextoDoCurso: string | null,
    oferta: OfertaCursoDto | null,
  ) {
    return {
      curso: contextoDoCurso ?? this.rotuloCompletoDoCurso(cursoId),
      local: this.rotuloDoLocal(localOfertaId),
      unidade: oferta ? rotularUnidade(oferta.unidadeOfertante) : '—',
    };
  }

  private catalogo<T extends { readonly id: string }>(
    leitura: LeituraDoVinculo<T>,
    rotular: (item: T) => string,
    contexto: string | null,
  ): CatalogoDoFormulario {
    return {
      opcoes: leitura.opcoes().map((item) => ({ valor: item.id, rotulo: rotular(item) })),
      leitura: leitura.leitura,
      contexto,
    };
  }

  private ler<T>(
    pagina: (cursor?: Cursor) => Observable<ApiResult<readonly T[]>>,
    idDoCampo: string,
    assunto: string,
  ): LeituraDoVinculo<T> {
    const mensagemDaFalha = signal(this.problemI18n.semResposta().title);
    const lookup = lookupCompleto<T>(
      (cursor) => this.observarPagina(pagina(cursor), mensagemDaFalha),
      this.destroyRef,
    );
    const mensagem = computed(() => mensagemDoCatalogo(assunto, mensagemDaFalha()));
    const leitura = this.acompanhar(lookup, idDoCampo, assunto, mensagem);
    return { ...lookup, leitura };
  }

  private observarPagina<T>(pagina: Observable<ApiResult<T>>, mensagem: WritableSignal<string>) {
    return pagina.pipe(
      tap({
        next: (resultado) => {
          if (!resultado.ok) mensagem.set(this.problemI18n.resolve(resultado.problem).title);
          this.avisarFalhaDoServidor(resultado);
        },
        error: () => mensagem.set(this.problemI18n.semResposta().title),
      }),
    );
  }

  private acompanhar<T>(
    lookup: LookupCompleto<T>,
    idDoCampo: string,
    assunto: string,
    mensagemDaFalha: Signal<string>,
  ): CatalogoAcompanhado {
    return acompanharCatalogo({
      assunto,
      falha: computed(() => (lookup.comErro() ? mensagemDaFalha() : null)),
      pendente: lookup.pendente,
      recarregar: () => lookup.recarregar(),
      destino: () => this.destinoDoCampo(idDoCampo),
    });
  }

  private destinoDoCampo(idDoCampo: string) {
    return destinoAcessivel(
      document.getElementById(idDoCampo),
      document.getElementById(ID_DO_TITULO_DA_LISTA),
    );
  }

  private avisarFalhaDoServidor(resultado: ApiResult<unknown>): void {
    if (!resultado.ok && resultado.problem.status >= 500) {
      this.notifications.errorFromProblem(resultado.problem);
    }
  }
}

function mensagemDoCatalogo(assunto: string, titulo: string): string {
  return `Não foi possível carregar os ${assunto}. ${titulo}`;
}
