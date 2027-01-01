import { DOCUMENT } from '@angular/common';
import {
  DestroyRef,
  Signal,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
  type WritableSignal,
} from '@angular/core';
import { UserContextService, idDaContaAutenticada } from '@uniplus/shared-auth/bootstrap';
import {
  ProblemI18nService,
  ReleituraEnquantoProcessa,
  ehRecusaDefinitiva,
  motivoDaRecusa,
  useApiResource,
  type ApiResult,
  type ProblemDetails,
  type UseApiResourceRef,
} from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  SituacaoDaClassificacaoDoItemCodigo,
  andamentoDoCalculoRequest,
  situacaoDaImportacaoRequest,
  type AndamentoDoCalculoDaClassificacaoDto,
  type EtapaDaImportacao,
  type SituacaoDaImportacaoDasNotasDto,
} from '@uniplus/shared-data/selecao';
import { acompanharLeitura, type LeituraAcompanhada } from '@uniplus/shared-ui/components';
import { MudancasNaImportacao } from './mudancas-na-importacao';

/** Com o cálculo em curso, a tela pergunta de novo em 5, 10, 15 e depois a cada 30 segundos. */
const RITMO = {
  esperasEmMs: [5_000, 10_000, 15_000, 30_000],
  limiteDeReleituras: 14,
  limiteDeFalhasSeguidas: 3,
} as const;

/** O que a leitura ainda deve antes de se confirmar: terminar ou dar certo. */
export type PendenciaDaLeitura = 'atualizando' | 'falhou';

interface Fonte {
  readonly chave: string;
  readonly resultado: ApiResult<SituacaoDaImportacaoDasNotasDto> | undefined;
}

/** O motivo da recusa dado ao acompanhamento vale até chegar outra leitura completa. */
function recusaAteAProximaLeitura(
  leitura: Signal<ApiResult<SituacaoDaImportacaoDasNotasDto> | undefined>,
): WritableSignal<string> {
  return linkedSignal<ApiResult<SituacaoDaImportacaoDasNotasDto> | undefined, string>({
    source: leitura,
    computation: (resultado, anterior) => (resultado === undefined ? (anterior?.value ?? '') : ''),
  });
}

/** A situação lida fica enquanto a seguinte não chega, e sai quando a API nega o acesso. */
function situacaoRetida(fonte: Signal<Fonte>): Signal<SituacaoDaImportacaoDasNotasDto | null> {
  return linkedSignal<Fonte, SituacaoDaImportacaoDasNotasDto | null>({
    source: fonte,
    computation: ({ chave, resultado }, anterior) => {
      if (resultado?.ok) return resultado.data;
      if (resultado !== undefined && ehRecusaDefinitiva(resultado.problem)) return null;
      return anterior?.source.chave === chave ? anterior.value : null;
    },
  });
}

/** Há confirmação valendo e o cálculo que ela iniciou ainda não terminou. */
function calculando(situacao: SituacaoDaImportacaoDasNotasDto | null): boolean {
  return (
    situacao?.confirmacao?.vale === true &&
    situacao.calculo.situacao.codigo === SituacaoDaClassificacaoDoItemCodigo.EM_ANDAMENTO
  );
}

/**
 * A situação da importação de uma etapa e, enquanto o cálculo corre, o acompanhamento dele. Criar
 * em contexto de injeção.
 */
export class LeituraDaImportacao {
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly mudancas = inject(MudancasNaImportacao);
  private readonly textos = inject(ProblemI18nService);
  private readonly pedidos = signal(0);
  private readonly usuario = inject(UserContextService);
  private readonly conta = computed(() => idDaContaAutenticada(this.usuario));
  /** A pergunta pelo andamento guarda a leitura completa que a originou: outra leitura a cancela. */
  private readonly pergunta = signal<{ readonly origem: unknown } | null>(null);

  private readonly recurso: UseApiResourceRef<SituacaoDaImportacaoDasNotasDto> = useApiResource(
    () => {
      this.pedidos();
      this.mudancas.revisao();
      // Outra conta não muda o endereço: é esta leitura que faz pedir de novo.
      this.conta();
      return situacaoDaImportacaoRequest(this.basePath, this.etapa());
    },
  );
  private readonly andamento: UseApiResourceRef<AndamentoDoCalculoDaClassificacaoDto> =
    useApiResource(() => {
      const origem = this.pergunta()?.origem;
      return origem !== undefined && origem === this.recurso.value()
        ? andamentoDoCalculoRequest(this.basePath, this.etapa())
        : undefined;
    });
  private readonly releitura = new ReleituraEnquantoProcessa(
    () => this.pergunta.set({ origem: this.recurso.value() }),
    inject(DOCUMENT),
    inject(DestroyRef),
    RITMO,
  );
  private readonly recusaDoAndamento = recusaAteAProximaLeitura(this.recurso.value);
  private readonly retida = situacaoRetida(
    computed(() => ({
      chave: `${this.conta()}/${this.etapa().processoSeletivoId}/${this.etapa().etapaId}`,
      resultado: this.recurso.value(),
    })),
  );

  readonly situacao = computed(() => (this.recusaDoAndamento() ? null : this.retida()));
  readonly lendo = this.recurso.isLoading;
  /** O motivo que a API deu para não mostrar a seção; vazio quando ela não recusou o acesso. */
  readonly recusa = computed(() => {
    const problema = this.recurso.problem();
    if (problema !== null && ehRecusaDefinitiva(problema)) return motivoDaRecusa(problema);
    return this.recusaDoAndamento();
  });
  readonly parouDeAtualizar = this.releitura.parou;
  readonly falha: LeituraAcompanhada;
  /** Enquanto há pendência, o que está na tela pode ser anterior à última mudança. */
  readonly pendencia = computed<PendenciaDaLeitura | null>(() => {
    if (this.falha.visivel()) return 'falhou';
    return this.lendo() ? 'atualizando' : null;
  });

  constructor(
    private readonly etapa: Signal<EtapaDaImportacao>,
    destino: () => HTMLElement | null | undefined,
  ) {
    this.falha = this.acompanharFalha(destino);
    effect(() => this.seguirSituacao());
    effect(() => this.seguirAndamento());
  }

  /** A pessoa pediu: a espera e os limites do acompanhamento voltam ao começo. */
  atualizar(): void {
    this.releitura.recomecar();
    this.reler();
  }

  private reler(): void {
    this.pedidos.update((numero) => numero + 1);
  }

  private acompanharFalha(destino: () => HTMLElement | null | undefined): LeituraAcompanhada {
    return acompanharLeitura({
      falha: computed(() => this.mensagemDaFalha()),
      pendente: this.recurso.isLoading,
      recarregar: () => this.atualizar(),
      registro: computed(() => {
        const etapa = this.etapa();
        return `${etapa.processoSeletivoId}|${etapa.etapaId}`;
      }),
      destino,
      recusada: computed(() => this.recusa() !== ''),
    });
  }

  private mensagemDaFalha(): string | null {
    const problema = this.recurso.problem();
    if (ehRecusaDefinitiva(problema)) return null;
    if (problema !== null) return this.textos.resolve(problema).title;
    return this.recurso.error() === undefined ? null : this.textos.semResposta().title;
  }

  /** A leitura completa que falha encerra o acompanhamento: o aviso dela oferece tentar de novo. */
  private seguirSituacao(): void {
    const resultado = this.recurso.value();
    if (resultado === undefined) return;
    untracked(() => {
      if (resultado.ok && calculando(resultado.data))
        this.releitura.aoTerminarALeitura({ tipo: 'lida', emProcessamento: true });
      else this.releitura.parar();
    });
  }

  private seguirAndamento(): void {
    const resultado = this.andamento.value();
    if (resultado === undefined) return;
    untracked(() => {
      if (!resultado.ok) return this.seguirFalhaDoAndamento(resultado.problem);
      // Terminado o cálculo, a leitura completa diz como ele terminou.
      if (!resultado.data.emAndamento) return this.reler();
      this.releitura.aoTerminarALeitura({ tipo: 'lida', emProcessamento: true });
    });
  }

  private seguirFalhaDoAndamento(problema: ProblemDetails): void {
    if (!ehRecusaDefinitiva(problema)) return this.releitura.aoTerminarALeitura({ tipo: 'falhou' });
    this.recusaDoAndamento.set(motivoDaRecusa(problema));
    this.releitura.aoTerminarALeitura({ tipo: 'recusada' });
  }
}
