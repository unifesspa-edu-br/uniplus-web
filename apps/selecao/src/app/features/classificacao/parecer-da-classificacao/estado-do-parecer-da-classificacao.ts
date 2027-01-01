import {
  Injectable,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { ListaPorCursor, useApiResource, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  pareceresDaClassificacaoRequest,
  situacaoDosPareceresRequest,
  type FiltroDosPareceres,
  type InscricaoComParecerDto,
  type LocalDaDecisao,
  type SituacaoDosPareceresDto,
} from '@uniplus/shared-data/selecao';
import { ehRecusaDeAcesso } from '../../../acesso/recusa-de-acesso';
import { AcessoPelaBanca } from '../../parecer-da-banca/acesso-pela-banca';
import type { EstadoDaPaginaDoParecer } from '../../parecer-da-banca/estado-da-pagina-do-parecer';
import { mudouConfiguracao } from '../../parecer-da-banca/recusas-do-ato';
import { alvoDoFiltro, type AlvoDoParecer } from './alvo-do-parecer';
import { linhaDoParecer } from './linha-do-parecer';
import { CODIGO_DO_CALCULO_SUBSTITUIDO } from './recusas-da-classificacao';

export const FILTRO_INICIAL_DOS_PARECERES: FiltroDosPareceres = {
  sentido: null,
  situacaoDoParecer: 'PENDENTE',
  grupoDeCausas: null,
};
export const FILTRO_DE_TODAS_AS_INSCRICOES: FiltroDosPareceres = {
  sentido: null,
  situacaoDoParecer: null,
  grupoDeCausas: null,
};

/** Sem escolha, abre no primeiro resultado que aceita parecer, depois no primeiro já calculado. */
function resultadoEmTela(
  resultados: readonly SituacaoDosPareceresDto[],
  escolhido: string | null,
): SituacaoDosPareceresDto | null {
  return (
    resultados.find((resultado) => resultado.produtoId === escolhido) ??
    resultados.find((resultado) => resultado.aceitaParecer) ??
    resultados.find((resultado) => resultado.calculo) ??
    resultados[0] ??
    null
  );
}

@Injectable()
export class EstadoDoParecerDaClassificacao implements EstadoDaPaginaDoParecer {
  private readonly banca = inject(AcessoPelaBanca);
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly local = signal<LocalDaDecisao | null>(null);
  private readonly escolhaDoProduto = signal<string | null>(null);
  /** O resultado que a pessoa escolheu; nulo enquanto ela não escolher. */
  readonly produtoEscolhido = this.escolhaDoProduto.asReadonly();
  readonly acesso = this.banca.situacao;
  readonly nomeDaBanca = this.banca.nomeDaBanca;
  private readonly localPermitido = computed(() =>
    this.acesso() === 'permitido' ? this.local() : null,
  );
  readonly situacao = useApiResource<readonly SituacaoDosPareceresDto[]>(() => {
    const local = this.localPermitido();
    return local ? situacaoDosPareceresRequest(this.basePath, local) : undefined;
  });
  private readonly resultadosPreservados = signal<readonly SituacaoDosPareceresDto[]>([]);
  readonly resultados = computed(() => this.situacao.data() ?? []);
  readonly releituraPendente = linkedSignal(() => {
    this.situacao.data();
    return false;
  });
  readonly resultado = computed(() => resultadoEmTela(this.resultados(), this.produtoEscolhido()));
  /** O cálculo anterior serve só para a lista manter o escopo enquanto a releitura não responde. */
  private readonly calculoIdPreservado = computed(() => {
    if (this.situacao.data() !== null || !this.situacao.isLoading()) return null;
    const preservado = resultadoEmTela(this.resultadosPreservados(), this.produtoEscolhido());
    return preservado?.calculo?.id ?? null;
  });
  readonly calculoId = computed(() => this.resultado()?.calculo?.id ?? this.calculoIdPreservado());
  readonly filtro = signal(FILTRO_INICIAL_DOS_PARECERES);
  readonly configuracaoMudou = signal(false);
  /** A lista foi pedida para um cálculo que já tinha sido substituído. */
  readonly calculoRefeito = signal(false);
  readonly resultadoPublicado = computed(() => this.resultado()?.resultadoPublicado === true);
  private readonly escopo = computed(() => {
    const local = this.localPermitido();
    const calculo = this.calculoId();
    return local && calculo ? JSON.stringify([local, calculo, this.filtro()]) : null;
  });
  readonly lista = new ListaPorCursor<InscricaoComParecerDto>({
    escopo: this.escopo,
    pedido: (pagina) => {
      const local = this.localPermitido();
      const calculo = this.calculoId();
      return local && calculo
        ? pareceresDaClassificacaoRequest(
            this.basePath,
            local,
            { calculoId: calculo, filtro: this.filtro() },
            pagina,
          )
        : undefined;
    },
  });
  readonly linhas = computed(() => this.lista.itens().map(linhaDoParecer));
  readonly total = this.lista.total;
  /** Quem vê os botões de parecer; o cálculo que não aceita os mostra indisponíveis. */
  readonly mostraAcoes = computed(
    () =>
      this.situacao.data() !== null &&
      !this.releituraPendente() &&
      !this.configuracaoMudou() &&
      !this.resultadoPublicado() &&
      this.calculoId() !== null,
  );
  readonly aceitaParecer = computed(() => this.resultado()?.aceitaParecer === true);

  constructor() {
    effect(() => {
      const problema = this.lista.problem() ?? this.situacao.problem();
      if (problema) untracked(() => this.tratarProblema(problema));
    });
    effect(() => {
      if (this.causasDoFiltroSairam()) untracked(() => this.aplicarFiltro({ grupoDeCausas: null }));
    });
  }

  /** O cálculo novo pode não ter o conjunto de causas escolhido no filtro. */
  private causasDoFiltroSairam(): boolean {
    const resultado = this.resultado();
    const grupo = this.filtro().grupoDeCausas;
    return !!resultado && !!grupo && !resultado.gruposDeCausas.some((item) => item.grupo === grupo);
  }

  iniciar(local: LocalDaDecisao): void {
    this.escolhaDoProduto.set(null);
    this.filtro.set(FILTRO_INICIAL_DOS_PARECERES);
    this.calculoRefeito.set(false);
    this.configuracaoMudou.set(false);
    this.resultadosPreservados.set([]);
    this.lista.descartar();
    this.local.set(local);
    void this.banca.ler(local);
  }

  private tratarProblema(problema: ProblemDetails): void {
    if (ehRecusaDeAcesso(problema)) this.banca.negar();
    // A leitura também recusa quando só a designação mudou: as ações em tela deixam de valer.
    if (mudouConfiguracao({ problema, incerta: false })) this.configuracaoMudou.set(true);
    if (problema.code === CODIGO_DO_CALCULO_SUBSTITUIDO) {
      this.calculoRefeito.set(true);
      this.relerSituacao();
    }
  }

  aplicarFiltro(mudanca: Partial<FiltroDosPareceres>): void {
    this.filtro.update((atual) => ({ ...atual, ...mudanca }));
    this.lista.recomecar();
  }

  /** O parecer para todas as inscrições do filtro; nulo quando o filtro não permite. */
  alvoDoFiltro(): AlvoDoParecer | null {
    const resultado = this.resultado();
    const calculoId = resultado?.calculo?.id;
    return resultado && calculoId
      ? alvoDoFiltro({
          consulta: { calculoId, filtro: this.filtro() },
          quantidade: this.total() ?? 0,
          grupos: resultado.gruposDeCausas,
        })
      : null;
  }

  /** As causas são de um cálculo: trocar de resultado desfaz o filtro por elas. */
  escolherResultado(produtoId: string): void {
    this.escolhaDoProduto.set(produtoId);
    this.calculoRefeito.set(false);
    this.aplicarFiltro({ grupoDeCausas: null });
  }

  tentarDeNovo(): void {
    const local = this.local();
    if (local) void this.banca.ler(local);
  }

  revalidarAcesso(): void {
    this.situacao.descartar();
    this.resultadosPreservados.set([]);
    this.relerSituacao();
    this.lista.descartar();
    this.banca.negar();
    this.tentarDeNovo();
  }

  atualizar(): void {
    this.configuracaoMudou.set(false);
    this.calculoRefeito.set(false);
    this.lista.recomecar();
    this.relerSituacao();
    this.tentarDeNovo();
  }

  reler(): void {
    this.lista.reler();
    this.relerSituacao();
  }

  /** A releitura de uma leitura em andamento troca o pedido e descarta o valor já carregado. */
  private relerSituacao(): void {
    if (this.situacao.isLoading()) {
      const dados = this.situacao.data();
      if (dados !== null) this.resultadosPreservados.set(dados);
    } else {
      this.resultadosPreservados.set([]);
    }
    this.situacao.reler();
  }

  relerSemAcoes(): void {
    this.releituraPendente.set(true);
    this.reler();
  }
}
