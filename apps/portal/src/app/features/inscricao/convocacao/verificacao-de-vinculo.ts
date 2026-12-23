import {
  DestroyRef,
  ErrorHandler,
  Injectable,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  EMPTY,
  type Observable,
  type Subscription,
  catchError,
  finalize,
  map,
  switchMap,
  timeout,
} from 'rxjs';
import type { ApiResult, ProblemDetails } from '@uniplus/shared-core/http';
import {
  type ConsultaDeVinculoDto,
  ConvocacoesApi,
  SituacaoDaConsultaDeVinculoCodigo,
} from '@uniplus/shared-data/selecao';
import { AnunciadorAoLeitorDeTela } from '@uniplus/shared-ui/components';

import { type AvisoDeVinculo, avisoDaRecusa, avisoDeVinculo } from './aviso-de-vinculo';
import { LeituraDaConvocacao } from './leitura-da-convocacao';
import { PreviaDosDocumentos } from './previa-dos-documentos';
import { situacaoDesatualizada } from './recusa-da-gravacao';
import { ehRecusaDaVerificacao } from './textos-do-aviso-de-vinculo';

/** A API espera até 12 segundos pelo sistema acadêmico antes de responder. */
const TEMPO_LIMITE_MS = 20_000;

const SITUACOES: ReadonlySet<string> = new Set(Object.values(SituacaoDaConsultaDeVinculoCodigo));

/**
 * Pede à API que verifique o vínculo de graduação da pessoa: uma vez sozinha a cada abertura do
 * formulário e, depois, só quando a pessoa pede. O pedido que não dá certo deixa a verificação
 * pendente, e nunca diz que não há vínculo. Provida pela página.
 */
@Injectable()
export class VerificacaoDeVinculo {
  private readonly api = inject(ConvocacoesApi);
  private readonly leitura = inject(LeituraDaConvocacao);
  private readonly previa = inject(PreviaDosDocumentos);
  private readonly erros = inject(ErrorHandler);
  private readonly destroyRef = inject(DestroyRef);
  private readonly verificando = signal(false);
  private emCurso: Subscription | null = null;

  private readonly vinculo = computed(() => this.leitura.carregada()?.vinculo);
  readonly aviso = computed<AvisoDeVinculo | null>(() => {
    const carga = this.leitura.carregada();
    if (!carga) return null;
    const { consulta, estevePendente, recusa } = carga.vinculo;
    if (recusa) return avisoDaRecusa(recusa);
    if (!consulta) return null;
    const verificando = this.verificando();
    return avisoDeVinculo({ consulta, estevePendente, verificando, resumo: carga.resumo });
  });
  /** Por que nada mais se salva nem se envia nesta abertura, ou nulo. */
  readonly recusa = computed(() => this.vinculo()?.recusa ?? null);
  readonly anuncio = new AnunciadorAoLeitorDeTela();
  private readonly texto = computed(() => this.aviso()?.texto ?? '');

  constructor() {
    this.verificarACadaAbertura();
    effect(() => {
      const texto = this.texto();
      untracked(() => this.anuncio.dizer(texto));
    });
  }

  verificar(): void {
    const carga = this.leitura.carregada();
    if (!carga?.vinculo.consulta?.podeVerificar || this.verificando()) return;
    this.verificando.set(true);
    this.emCurso = this.api
      .consultarVinculo(carga.identificacao)
      .pipe(
        timeout({ first: TEMPO_LIMITE_MS, with: () => EMPTY }),
        switchMap((resposta) => this.tratar(resposta)),
        catchError(() => this.respostaIlegivel()),
        finalize(() => this.verificando.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  /**
   * Passa a pedir de novo a lista de documentos montada sem o resultado. Chamar depois de a prévia passar a
   * acompanhar o formulário: ao adotar a lista que chega com ele, ela abandona o que já tinha pedido.
   */
  acompanharOsDocumentos(): void {
    effect(() => {
      if (this.vinculo()?.documentosSemOResultado) untracked(() => this.previa.pedirDeNovo());
    });
  }

  /** A nova leitura abandona o pedido da anterior, que pode ser de outra convocação. */
  private verificarACadaAbertura(): void {
    this.leitura.andamentoDaLeitura.pipe(takeUntilDestroyed()).subscribe(({ tipo }) => {
      this.emCurso?.unsubscribe();
      if (tipo === 'pronto') this.verificar();
    });
  }

  private tratar(resposta: ApiResult<ConsultaDeVinculoDto>): Observable<void> {
    if (!resposta.ok) return this.tratarProblema(resposta.problem);
    if (!SITUACOES.has(resposta.data.situacao.codigo)) return this.respostaIlegivel();
    this.leitura.adotarConsultaDeVinculo(resposta.data);
    return EMPTY;
  }

  private tratarProblema(problema: ProblemDetails): Observable<void> {
    if (situacaoDesatualizada(problema)) return this.relerASituacao();
    if (ehRecusaDaVerificacao(problema.code)) this.leitura.adotarRecusaDaVerificacao(problema.code);
    return EMPTY;
  }

  private relerASituacao(): Observable<void> {
    return this.leitura.reler().pipe(
      map((relido) => {
        if (relido.ok) this.leitura.adotarSituacao(relido.data);
      }),
    );
  }

  /** O erro registrado não leva a resposta nem a causa: ter vínculo é dado pessoal. */
  private respostaIlegivel(): Observable<never> {
    this.erros.handleError(new Error('Não foi possível ler a resposta da verificação de vínculo.'));
    return EMPTY;
  }
}
