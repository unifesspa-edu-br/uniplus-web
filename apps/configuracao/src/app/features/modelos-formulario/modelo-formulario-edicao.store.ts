import { HttpParams } from '@angular/common/http';
import { DestroyRef, Injectable, Signal, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import {
  coletarPaginas,
  ProblemI18nService,
  STATUS_HTTP,
  useApiResource,
  withVendorMime,
} from '@uniplus/shared-core/http';
import {
  CONFIGURACAO_BASE_PATH,
  dadoComOperadores,
  DadoDoCatalogoDto,
  TipoFaseDto,
  ModeloFormularioView,
  ModalidadesApi,
  type ModalidadeDto,
  TermosConsentimentoApi,
  TipoDocumentoDto,
  TipoProcessoDto,
  VocabulariosDeConfiguracaoApi,
  comEscopoPeloCodigo,
} from '@uniplus/shared-data/configuracao';
import { criarVocabulario } from '@uniplus/shared-data/utils';
import { codigoComNome } from '@uniplus/shared-utils';
import { SELECAO_BASE_PATH, type OpcaoDeComprovacaoDto } from '@uniplus/shared-data/selecao';
import {
  termoDisponivelDe,
  type OpcaoDoDocumento,
  type TermoDisponivel,
} from '@uniplus/shared-inscricao/formulario';
import {
  acompanharLeitura,
  type LeituraAcompanhada,
  type OpcoesDaLeitura,
} from '@uniplus/shared-ui/components';

/** O título do modelo fica na tela quando o aviso de falha sai com o botão: é para onde o foco volta. */
const ID_DO_TITULO_DO_MODELO = 'cfg-modelo-titulo';

/** Sem o item lido a tela não faz o que a mensagem diz. */
const SEM_OS_TERMOS =
  'Sem a lista de termos não é possível exigir um termo novo nem trocar a versão.';
const SEM_O_CATALOGO = 'Sem o catálogo não é possível acrescentar campos nem declarar condições.';
const SEM_OS_TIPOS =
  'Sem os tipos de processo o campo Tipo de processo não lista as opções nem mostra o tipo do modelo.';
const SEM_OS_TIPOS_DE_CAMPO =
  'Sem os tipos de campo, os cartões dos campos mostram o código técnico no lugar do nome.';
const SEM_O_VOCABULARIO =
  'Sem as fases, os tipos de documento e as consequências do indeferimento não é possível acrescentar documentos exigidos.';

function modalidadesDoCatalogo(modalidades: readonly ModalidadeDto[]) {
  return {
    codigos: modalidades.map(({ codigo }) => codigo),
    rotulos: new Map(modalidades.map(({ codigo, nome }) => [codigo, codigoComNome(codigo, nome)])),
  };
}

function leituraNoTitulo(opcoes: Omit<OpcoesDaLeitura, 'destino'>): LeituraAcompanhada {
  return acompanharLeitura({
    ...opcoes,
    destino: () => document.getElementById(ID_DO_TITULO_DO_MODELO),
  });
}

function falhaCom(falhou: Signal<boolean>, mensagem: string): Signal<string | null> {
  return computed(() => (falhou() ? mensagem : null));
}

@Injectable()
export class ModeloFormularioEdicaoStore {
  private readonly basePath = inject(CONFIGURACAO_BASE_PATH);
  private readonly selecaoBasePath = inject(SELECAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly modalidadesApi = inject(ModalidadesApi);
  private readonly termosApi = inject(TermosConsentimentoApi);
  private readonly vocabulariosApi = inject(VocabulariosDeConfiguracaoApi);
  private readonly destroyRef = inject(DestroyRef);
  readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  private readonly detalhe = useApiResource<ModeloFormularioView>(() => ({
    url: `${this.basePath}/api/configuracao/admin/modelos-formulario/${this.id}`,
    context: withVendorMime('modelo-formulario', 1),
  }));
  readonly catalogo = useApiResource<readonly DadoDoCatalogoDto[]>(() => ({
    url: `${this.basePath}/api/configuracao/dados-candidato`,
    context: withVendorMime('dado-candidato', 1),
  }));
  private readonly tiposDeFase = useApiResource<readonly TipoFaseDto[]>(() => ({
    url: `${this.basePath}/api/configuracao/tipos-de-fase`,
    params: new HttpParams().set('limit', '100'),
    context: withVendorMime('tipo-fase', 1),
  }));
  private readonly tiposDocumento = useApiResource<readonly TipoDocumentoDto[]>(() => ({
    url: `${this.basePath}/api/configuracao/tipos-documento`,
    params: new HttpParams().set('limit', '100'),
    context: withVendorMime('tipo-documento', 1),
  }));
  private readonly consequenciasDoDescumprimento = useApiResource<readonly OpcaoDeComprovacaoDto[]>(
    () => ({
      url: `${this.selecaoBasePath}/api/selecao/vocabularios/consequencias-do-descumprimento`,
      context: withVendorMime('consequencias-do-descumprimento', 1),
    }),
  );
  private readonly tipos = useApiResource<readonly TipoProcessoDto[]>(() => ({
    url: `${this.basePath}/api/configuracao/tipos-processo`,
    params: new HttpParams().set('limit', '100'),
    context: withVendorMime('tipo-processo', 1),
  }));

  /** Os tipos de campo da API: o cartão de cada item mostra o texto do código. */
  readonly tiposDeCampo = criarVocabulario(
    () => this.vocabulariosApi.listar('tipos-campo'),
    'Nenhum tipo de campo disponível.',
  );

  readonly modelo = this.detalhe.data;
  readonly carregando = this.detalhe.isLoading;
  readonly erroAoCarregar = computed(() => {
    const problem = this.detalhe.problem();
    return problem
      ? this.problemI18n.resolve(problem).title
      : this.detalhe.error()
        ? this.problemI18n.semResposta().title
        : null;
  });
  /** O modelo não existe: não há o que tentar de novo, e a saída é a volta à lista. */
  readonly naoEncontrado = computed(
    () => this.detalhe.problem()?.status === STATUS_HTTP.NAO_ENCONTRADO,
  );
  readonly dados = computed(() => this.catalogo.data()?.map(dadoComOperadores) ?? []);
  /** O catálogo como o editor de formulário o lê: o escopo é o código. */
  readonly dadosDoEditor = computed(() =>
    comEscopoPeloCodigo(this.catalogo.isLoading() || this.catalogoComErro() ? [] : this.dados()),
  );
  readonly catalogoComErro = computed(
    () => this.catalogo.problem() !== null || this.catalogo.error() !== undefined,
  );
  readonly tiposDeProcesso = computed(() => this.tipos.data() ?? []);
  readonly tiposComErro = computed(
    () => this.tipos.problem() !== null || this.tipos.error() !== undefined,
  );
  readonly fasesDoEditor = computed(() => this.tiposDeFase.data() ?? []);
  readonly fases = computed<readonly OpcaoDoDocumento[]>(() =>
    (this.tiposDeFase.data() ?? []).map(({ codigo, nome }) => ({ codigo, nome })),
  );
  readonly tiposDeDocumento = computed<readonly OpcaoDoDocumento[]>(() =>
    (this.tiposDocumento.data() ?? []).map(({ codigo, nome }) => ({ codigo, nome })),
  );
  readonly consequencias = computed(() => this.consequenciasDoDescumprimento.data() ?? []);
  readonly vocabularioDosDocumentosComErro = computed(() =>
    [this.tiposDeFase, this.tiposDocumento, this.consequenciasDoDescumprimento].some(
      (recurso) => recurso.problem() !== null || recurso.error() !== undefined,
    ),
  );
  readonly modalidades = signal<{
    codigos: readonly string[];
    rotulos: ReadonlyMap<string, string>;
  }>({
    codigos: [],
    rotulos: new Map(),
  });
  readonly modalidadesComErro = signal(false);
  readonly modalidadesCarregando = signal(true);
  readonly leituraDasModalidades = leituraNoTitulo({
    assunto: 'modalidades',
    falha: falhaCom(
      this.modalidadesComErro,
      'Sem as modalidades não é possível declarar condições de modalidade.',
    ),
    pendente: this.modalidadesCarregando,
    recarregar: () => this.carregarModalidades(),
  });
  readonly termosDisponiveis = signal<readonly TermoDisponivel[]>([]);
  readonly termosComErro = signal(false);
  readonly termosCarregando = signal(false);
  readonly vocabularioDosDocumentosCarregando = computed(
    () =>
      this.tiposDeFase.isLoading() ||
      this.tiposDocumento.isLoading() ||
      this.consequenciasDoDescumprimento.isLoading(),
  );

  readonly leituraDoModelo = leituraNoTitulo({
    assunto: 'modelo',
    falha: computed(() => (this.naoEncontrado() ? null : this.erroAoCarregar())),
    pendente: this.carregando,
    recusada: this.naoEncontrado,
    recarregar: () => this.recarregar(),
  });
  readonly leituraDosTermos = leituraNoTitulo({
    assunto: 'termos',
    falha: falhaCom(this.termosComErro, SEM_OS_TERMOS),
    pendente: this.termosCarregando,
    recarregar: () => this.carregarTermos(),
  });
  readonly leituraDoCatalogo = leituraNoTitulo({
    assunto: 'catálogo',
    falha: falhaCom(this.catalogoComErro, SEM_O_CATALOGO),
    pendente: this.catalogo.isLoading,
    recarregar: () => this.catalogo.reload(),
  });
  readonly leituraDosTipos = leituraNoTitulo({
    assunto: 'tipos de processo',
    falha: falhaCom(this.tiposComErro, SEM_OS_TIPOS),
    pendente: this.tipos.isLoading,
    recarregar: () => this.tipos.reload(),
  });
  readonly leituraDosTiposDeCampo = leituraNoTitulo({
    assunto: 'tipos de campo',
    falha: computed(() => (this.tiposDeCampo.erro() ? SEM_OS_TIPOS_DE_CAMPO : null)),
    pendente: this.tiposDeCampo.carregando,
    recarregar: () => this.tiposDeCampo.recarregar(),
  });
  readonly leituraDoVocabulario = leituraNoTitulo({
    assunto: 'vocabulário',
    falha: falhaCom(this.vocabularioDosDocumentosComErro, SEM_O_VOCABULARIO),
    pendente: this.vocabularioDosDocumentosCarregando,
    recarregar: () => this.recarregarVocabularioDosDocumentos(),
  });

  constructor() {
    this.carregarModalidades();
    this.carregarTermos();
    this.tiposDeCampo.carregar();
  }

  carregarModalidades(): void {
    this.modalidadesCarregando.set(true);
    this.modalidades.set(modalidadesDoCatalogo([]));
    coletarPaginas((cursor) => this.modalidadesApi.listar({ limit: 100, cursor }))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => {
        this.modalidadesCarregando.set(false);
        this.modalidadesComErro.set(!resultado.ok);
        if (resultado.ok) this.modalidades.set(modalidadesDoCatalogo(resultado.data));
      });
  }

  carregarTermos(): void {
    this.termosCarregando.set(true);
    this.termosApi
      .listarComVersoes()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((termos) => {
        this.termosCarregando.set(false);
        this.termosComErro.set(!termos.ok);
        if (termos.ok) this.termosDisponiveis.set(termos.data.map(termoDisponivelDe));
      });
  }

  recarregarVocabularioDosDocumentos(): void {
    this.tiposDeFase.reload();
    this.tiposDocumento.reload();
    this.consequenciasDoDescumprimento.reload();
  }

  recarregar(): void {
    this.detalhe.reload();
  }
}
