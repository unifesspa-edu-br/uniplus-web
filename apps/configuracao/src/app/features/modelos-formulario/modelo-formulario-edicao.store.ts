import { HttpParams } from '@angular/common/http';
import { DestroyRef, Injectable, Signal, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import {
  ProblemI18nService,
  STATUS_HTTP,
  useApiResource,
  withVendorMime,
} from '@uniplus/shared-core/http';
import {
  CONFIGURACAO_BASE_PATH,
  fatoComOperadores,
  FatoDoCatalogoDto,
  FaseCanonicaDto,
  ModeloFormularioView,
  TermosConsentimentoApi,
  TipoDocumentoDto,
  TipoProcessoDto,
  VocabulariosDeConfiguracaoApi,
  comEscopoPeloCodigo,
  criarVocabulario,
} from '@uniplus/shared-data/configuracao';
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
  private readonly termosApi = inject(TermosConsentimentoApi);
  private readonly vocabulariosApi = inject(VocabulariosDeConfiguracaoApi);
  private readonly destroyRef = inject(DestroyRef);
  readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  private readonly detalhe = useApiResource<ModeloFormularioView>(() => ({
    url: `${this.basePath}/api/configuracao/admin/modelos-formulario/${this.id}`,
    context: withVendorMime('modelo-formulario', 1),
  }));
  readonly catalogo = useApiResource<readonly FatoDoCatalogoDto[]>(() => ({
    url: `${this.basePath}/api/configuracao/fatos-candidato`,
    context: withVendorMime('fato-candidato', 1),
  }));
  private readonly fasesCanonicas = useApiResource<readonly FaseCanonicaDto[]>(() => ({
    url: `${this.basePath}/api/configuracao/fases-canonicas`,
    params: new HttpParams().set('limit', '100'),
    context: withVendorMime('fase-canonica', 1),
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
    'Não foi possível carregar os tipos de campo.',
  );

  readonly modelo = this.detalhe.data;
  readonly carregando = this.detalhe.isLoading;
  readonly erroAoCarregar = computed(() => {
    const problem = this.detalhe.problem();
    return problem
      ? this.problemI18n.resolve(problem).title
      : this.detalhe.error()
        ? 'Erro inesperado ao carregar o modelo.'
        : null;
  });
  /** O modelo não existe: não há o que tentar de novo, e a saída é a volta à lista. */
  readonly naoEncontrado = computed(
    () => this.detalhe.problem()?.status === STATUS_HTTP.NAO_ENCONTRADO,
  );
  readonly fatos = computed(() => this.catalogo.data()?.map(fatoComOperadores) ?? []);
  /** O catálogo como o editor de formulário o lê: o escopo é o código. */
  readonly fatosDoEditor = computed(() => comEscopoPeloCodigo(this.fatos()));
  readonly catalogoComErro = computed(
    () => this.catalogo.problem() !== null || this.catalogo.error() !== undefined,
  );
  readonly tiposDeProcesso = computed(() => this.tipos.data() ?? []);
  readonly tiposComErro = computed(
    () => this.tipos.problem() !== null || this.tipos.error() !== undefined,
  );
  readonly fases = computed<readonly OpcaoDoDocumento[]>(() =>
    (this.fasesCanonicas.data() ?? []).map(({ codigo, nome, permiteComplementacao }) => ({
      codigo,
      nome,
      permiteComplementacao,
    })),
  );
  readonly tiposDeDocumento = computed<readonly OpcaoDoDocumento[]>(() =>
    (this.tiposDocumento.data() ?? []).map(({ codigo, nome }) => ({ codigo, nome })),
  );
  readonly consequencias = computed(() => this.consequenciasDoDescumprimento.data() ?? []);
  readonly vocabularioDosDocumentosComErro = computed(() =>
    [this.fasesCanonicas, this.tiposDocumento, this.consequenciasDoDescumprimento].some(
      (recurso) => recurso.problem() !== null || recurso.error() !== undefined,
    ),
  );
  readonly termosDisponiveis = signal<readonly TermoDisponivel[]>([]);
  readonly termosComErro = signal(false);
  readonly termosCarregando = signal(false);
  readonly vocabularioDosDocumentosCarregando = computed(
    () =>
      this.fasesCanonicas.isLoading() ||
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
    this.carregarTermos();
    this.tiposDeCampo.carregar();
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
    this.fasesCanonicas.reload();
    this.tiposDocumento.reload();
    this.consequenciasDoDescumprimento.reload();
  }

  recarregar(): void {
    this.detalhe.reload();
  }
}
