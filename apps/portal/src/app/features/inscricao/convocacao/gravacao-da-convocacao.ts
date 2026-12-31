import {
  DestroyRef,
  ErrorHandler,
  Injectable,
  type Signal,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { type Observable, type Subscription, catchError, finalize, map, of, switchMap } from 'rxjs';
import {
  type ApiFailure,
  type ApiOk,
  type ApiResult,
  ChaveDeSubstituicao,
  ProblemI18nService,
} from '@uniplus/shared-core/http';
import {
  ConvocacoesApi,
  type FormularioDaConvocacaoDto,
  type ReciboDaConvocacaoDto,
} from '@uniplus/shared-data/selecao';
import { AnunciadorAoLeitorDeTela } from '@uniplus/shared-ui/components';

import { ConsultaRepetivel } from '../formulario/consulta-repetivel';
import type { Operacao } from '../formulario/gravacao-da-inscricao.tipo';
import type { ContextoDaReaplicacao } from '../formulario/reaplicacao-do-formulario';
import { CONFLITOS } from '../formulario/recusas-da-inscricao';
import { type ConvocacaoCarregada, LeituraDaConvocacao } from './leitura-da-convocacao';
import { type RascunhoNaTela, corpoDoRascunho } from './rascunho-na-tela';
import {
  type RecusaDaGravacao,
  recusaDaGravacao,
  recusadaAntesDeGravar,
  recusaSemConfirmacao,
  situacaoDesatualizada,
} from './recusa-da-gravacao';

/** O formulário mudou no servidor, visto ao gravar ou depois de enviar ou remover um documento. */
export interface MudancaNoServidor {
  readonly avisos: ContextoDaReaplicacao;
  /** O que a pessoa pediu e a mudança impediu; nulo quando ela só mexeu num documento. */
  readonly operacao: Operacao | null;
}

/** Um envio que a API aceitou e a versão em que ele deixou o formulário. */
export interface EnvioAceito {
  readonly recibo: ReciboDaConvocacaoDto;
  readonly eTag: string | null;
}

interface Gravacao<T> {
  readonly operacao: Operacao;
  readonly rascunho: RascunhoNaTela;
  readonly chamada: (carga: ConvocacaoCarregada) => Observable<ApiResult<T>>;
  readonly concluir: (resultado: ApiOk<T>) => void;
  /** Se, depois desta falha, o servidor ainda pode ter gravado o pedido. */
  readonly semConfirmacao: (falha: ApiFailure) => boolean;
}

/**
 * Salva o rascunho e envia o formulário da convocação, uma gravação por vez. Quando o servidor tem uma
 * versão mais nova, relê e põe por cima o que a pessoa não gravou, sem gravar de novo: só ela, depois de
 * conferir, repete o pedido. Provida pela página.
 */
@Injectable()
export class GravacaoDaConvocacao {
  private readonly api = inject(ConvocacoesApi);
  private readonly leitura = inject(LeituraDaConvocacao);
  private readonly problemas = inject(ProblemI18nService);
  private readonly erros = inject(ErrorHandler);
  private readonly destroyRef = inject(DestroyRef);
  private emCurso: Subscription | null = null;
  /** A mesma chave ao repetir o mesmo envio depois de uma falha de rede; outra quando algo mudou. */
  private readonly chaveDoEnvio = new ChaveDeSubstituicao();
  private readonly contagemDeEnvios = signal(0);
  /** A leitura do formulário depois de uma recusa, que segura a gravação até responder. */
  readonly consulta = new ConsultaRepetivel();

  readonly operacao = signal<Operacao | null>(null);
  readonly ocupada = computed(() => this.operacao() !== null);
  readonly salvo = signal(false);
  readonly enviado = signal<EnvioAceito | null>(null);
  /** Quantos envios a API já aceitou nesta página: cada um pede uma nova leitura do formulário. */
  readonly enviosAceitos: Signal<number> = this.contagemDeEnvios.asReadonly();
  readonly recusa = signal<RecusaDaGravacao | null>(null);
  /** O que a pessoa precisa conferir depois de o formulário ter mudado no servidor. */
  readonly conflito = signal<MudancaNoServidor | null>(null);
  readonly anuncio = new AnunciadorAoLeitorDeTela();

  salvar(rascunho: RascunhoNaTela, depoisDeSalvar?: () => void): void {
    if (!this.leitura.carregada()?.aceitaRascunho) return;
    this.gravar<FormularioDaConvocacaoDto>(
      {
        operacao: 'salvando',
        rascunho,
        chamada: (carga) => this.pedirOSalvamento(carga, rascunho),
        concluir: ({ data }) => this.concluirOSalvamento(data),
        semConfirmacao: () => false,
      },
      depoisDeSalvar,
    );
  }

  /** Envia pela primeira vez ou de novo: o pedido é o mesmo. */
  enviar(rascunho: RascunhoNaTela): void {
    if (!this.leitura.carregada()?.aceitaEnvio) return;
    this.gravar<ReciboDaConvocacaoDto>({
      operacao: 'enviando',
      rascunho,
      chamada: (carga) => this.pedirOEnvio(carga, rascunho),
      concluir: ({ data, headers }) => this.concluirOEnvio(data, headers.get('ETag')),
      semConfirmacao: (falha) =>
        this.chaveDoEnvio.recusada(falha) && !recusadaAntesDeGravar(falha.problem),
    });
  }

  /**
   * O formulário recomeçou sem que a pessoa pedisse para gravar: ela precisa conferir o que mudou. O
   * recibo do envio continua na tela, porque o envio valeu.
   */
  avisarMudanca(avisos: ContextoDaReaplicacao): void {
    const enviado = this.enviado();
    this.recomecar();
    this.enviado.set(enviado);
    this.conflito.set({ avisos, operacao: null });
  }

  /** Abandona a gravação em curso e tira da tela o resultado da anterior. */
  recomecar(): void {
    this.emCurso?.unsubscribe();
    this.salvo.set(false);
    this.enviado.set(null);
    this.recusa.set(null);
    this.conflito.set(null);
    this.anuncio.dizer('');
  }

  private gravar<T>(gravacao: Gravacao<T>, depoisDeGravar?: () => void): void {
    const carga = this.leitura.carregada();
    if (!carga || this.ocupada()) return;
    this.recomecar();
    this.operacao.set(gravacao.operacao);
    this.emCurso = gravacao
      .chamada(carga)
      .pipe((resposta) => this.concluir(resposta, gravacao), takeUntilDestroyed(this.destroyRef))
      .subscribe((gravou) => {
        if (gravou) depoisDeGravar?.();
      });
  }

  private concluir<T>(
    resposta: Observable<ApiResult<T>>,
    gravacao: Gravacao<T>,
  ): Observable<boolean> {
    return resposta.pipe(
      switchMap((resultado) => this.tratar(resultado, gravacao)),
      catchError(() => of(this.respostaIlegivel(gravacao))),
      finalize(() => this.operacao.set(null)),
    );
  }

  /** Emite se o pedido foi gravado. */
  private tratar<T>(resultado: ApiResult<T>, gravacao: Gravacao<T>): Observable<boolean> {
    if (resultado.ok) {
      gravacao.concluir(resultado);
      return of(true);
    }
    const semConfirmacao = gravacao.semConfirmacao(resultado);
    if (CONFLITOS.has(resultado.problem.code)) return this.relerComOQueNaoFoiGravado(gravacao);
    this.recusar(resultado, gravacao, semConfirmacao);
    return situacaoDesatualizada(resultado.problem)
      ? this.consulta.acompanhar(() => this.leitura.relerSituacao()).pipe(map(() => false))
      : of(false);
  }

  private concluirOSalvamento(aberto: FormularioDaConvocacaoDto): void {
    this.leitura.adotarSalvo(aberto);
    this.salvo.set(true);
    this.anuncio.dizer('Rascunho salvo.');
  }

  private pedirOSalvamento(
    { identificacao, gravado, eTag }: ConvocacaoCarregada,
    rascunho: RascunhoNaTela,
  ): Observable<ApiResult<FormularioDaConvocacaoDto>> {
    return this.api.salvarRascunho(identificacao, corpoDoRascunho(gravado, rascunho), eTag);
  }

  private pedirOEnvio(
    { identificacao, gravado, eTag }: ConvocacaoCarregada,
    rascunho: RascunhoNaTela,
  ): Observable<ApiResult<ReciboDaConvocacaoDto>> {
    const corpo = corpoDoRascunho(gravado, rascunho);
    const contexto = this.chaveDoEnvio.contextoPara([identificacao, corpo, eTag]);
    return this.api.enviar(identificacao, corpo, eTag, contexto);
  }

  private concluirOEnvio(recibo: ReciboDaConvocacaoDto, eTag: string | null): void {
    this.chaveDoEnvio.renovar();
    this.enviado.set({ recibo, eTag });
    this.contagemDeEnvios.update((n) => n + 1);
  }

  private relerComOQueNaoFoiGravado<T>(gravacao: Gravacao<T>): Observable<boolean> {
    return this.consulta
      .acompanhar(() => this.leitura.reler())
      .pipe(
        map((relido) => {
          if (relido.ok) this.recomecarCom(relido.data, gravacao);
          else this.recusar(relido, gravacao);
          return false;
        }),
      );
  }

  private recomecarCom<T>(
    relido: FormularioDaConvocacaoDto,
    { operacao, rascunho }: Gravacao<T>,
  ): void {
    const avisos = this.leitura.recomecarCom(relido, rascunho.edicao);
    this.conflito.set({ avisos, operacao });
  }

  private recusar<T>({ problem }: ApiFailure, gravacao: Gravacao<T>, semConfirmacao = false): void {
    const titulo = this.problemas.resolve(problem).title;
    const { operacao, rascunho } = gravacao;
    const pedido = { operacao, enviada: rascunho.simulacao };
    this.recusa.set(
      semConfirmacao
        ? recusaSemConfirmacao(titulo, pedido)
        : recusaDaGravacao(problem, titulo, pedido),
    );
  }

  /** O erro registrado não leva a resposta nem a causa: as duas podem trazer dado pessoal. */
  private respostaIlegivel<T>({ operacao, rascunho }: Gravacao<T>): boolean {
    this.erros.handleError(new Error('Não foi possível ler a resposta da gravação da convocação.'));
    const geral = { titulo: this.problemas.semResposta().title, causas: [] };
    this.recusa.set({ operacao, geral, dasRespostas: [], enviada: rascunho.simulacao });
    return false;
  }
}
