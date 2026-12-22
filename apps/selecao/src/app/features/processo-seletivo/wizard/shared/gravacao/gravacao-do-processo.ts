import { HttpContext } from '@angular/common/http';
import { Injectable, OnDestroy, Signal, signal } from '@angular/core';
import { Observable, Subject, firstValueFrom } from 'rxjs';
import { ApiResult, ChaveDeSubstituicao, isApiOk } from '@uniplus/shared-core/http';

import { ChaveRetida } from './chave-retida';
import { GRAVACAO_SEM_RESPOSTA, ResultadoDaGravacao, SUPERADO } from './resultado-da-gravacao';

export type RecursoDoProcesso =
  | 'provaPresencial'
  | 'taxa'
  | 'distribuicao'
  | 'preenchimentoDasVagas'
  | 'opcoesDeCurso'
  | 'etapas'
  | 'documentosExigidos'
  | 'cronograma'
  | 'algoritmoContagem'
  | 'classificacao'
  | 'opcoesDosDados'
  | 'fada'
  | 'desempate'
  | 'atendimento'
  | 'publicacao'
  | 'cabecalhoDoFormulario'
  | 'itensDoFormulario'
  | 'termosDoFormulario'
  | 'aplicacaoDeModelo'
  | 'referenciaTemporal'
  | 'identificadorLegivel'
  | 'localidade'
  | 'iniciacaoDoEdital';

export type OperacaoRetida = 'criacao' | 'confirmacaoDoEdital';

type EnvioDoPedido<T> = (contexto: HttpContext) => Observable<ApiResult<T>>;

/**
 * Ponto único por onde a configuração do processo é gravada: a geração do cadastro, a
 * `Idempotency-Key` de cada recurso e a tradução da resposta em `ResultadoDaGravacao`.
 *
 * A geração muda a cada descarte. Uma resposta que chega depois de o editor passar a outro
 * processo não pode escrever por cima das chaves novas: a retentativa do cadastro atual usaria
 * uma chave diferente da que o servidor viu.
 */
@Injectable()
export class GravacaoDoProcesso implements OnDestroy {
  private readonly confirmacoes = new Subject<{ recurso: RecursoDoProcesso; passo: string }>();
  readonly gravacaoConfirmadaNaRepeticao = this.confirmacoes.asObservable();

  confirmarRepeticao(aviso: { recurso: RecursoDoProcesso; passo: string }): void {
    this.confirmacoes.next(aviso);
  }

  private readonly recusas = new Subject<{ recurso: RecursoDoProcesso; passo: string }>();
  /** Emitida com a caixa de erro do passo já preenchida com a recusa da repetição. */
  readonly gravacaoRecusadaNaRepeticao = this.recusas.asObservable();

  recusarRepeticao(aviso: { recurso: RecursoDoProcesso; passo: string }): void {
    this.recusas.next(aviso);
  }

  private readonly numeroDaGeracao = signal(0);
  readonly geracao: Signal<number> = this.numeroDaGeracao.asReadonly();
  private readonly recursoPendente = signal<RecursoDoProcesso | null>(null);
  readonly gravacaoSemResposta = this.recursoPendente.asReadonly();
  readonly passoDaGravacaoPendente = signal<string | null>(null);
  readonly enviando = signal(false);
  readonly partesGravadasAntesDaPendencia = signal<readonly RecursoDoProcesso[]>([]);
  private sequencia: { passo: string; partes: RecursoDoProcesso[] } | null = null;
  private repeticao: (() => Promise<ResultadoDaGravacao<unknown>>) | null = null;

  // Cada recurso tem a sua chave: compartilhá-la faria a gravação de um invalidar a do outro.
  private readonly chaves = new Map<RecursoDoProcesso, ChaveDeSubstituicao>();
  private readonly retidas: Record<OperacaoRetida, ChaveRetida> = {
    criacao: new ChaveRetida(),
    confirmacaoDoEdital: new ChaveRetida(),
  };

  async gravar<T = void>(
    recurso: RecursoDoProcesso,
    intencao: unknown,
    enviar: EnvioDoPedido<T>,
  ): Promise<ResultadoDaGravacao<T>> {
    const geracao = this.geracao();
    const chave = this.chaveDe(recurso);
    const result = await firstValueFrom(enviar(this.contextoDa(chave.contextoPara(intencao))));

    return geracao !== this.geracao() ? superado() : this.resultadoDa(chave, result);
  }

  iniciarSequencia(passo: string): void {
    this.sequencia = { passo, partes: [] };
  }

  encerrarSequencia(): void {
    this.sequencia = null;
  }

  async gravarPasso<C, T = void>(
    recurso: RecursoDoProcesso,
    corpo: C,
    enviar: (corpo: C, contexto: HttpContext) => Observable<ApiResult<T>>,
    passo: string,
  ): Promise<ResultadoDaGravacao<T>> {
    if (this.recursoPendente() !== null) return semResposta();
    const copia = structuredClone(corpo);
    const geracao = this.geracao();
    const chave = new ChaveRetida();
    this.registrarPendencia(recurso, passo);
    this.repeticao = () => this.enviarPasso(copia, enviar, chave, geracao);
    return this.enviarPasso(copia, enviar, chave, geracao);
  }

  private registrarPendencia(recurso: RecursoDoProcesso, passo: string): void {
    this.recursoPendente.set(recurso);
    this.passoDaGravacaoPendente.set(this.sequencia?.passo ?? passo);
    this.partesGravadasAntesDaPendencia.set([...(this.sequencia?.partes ?? [])]);
  }

  async repetirGravacaoPendente(): Promise<ResultadoDaGravacao<unknown> | null> {
    if (this.enviando() || this.repeticao === null) return null;
    return this.repeticao();
  }

  private async enviarPasso<C, T>(
    corpo: C,
    enviar: (corpo: C, contexto: HttpContext) => Observable<ApiResult<T>>,
    chave: ChaveRetida,
    geracao: number,
  ): Promise<ResultadoDaGravacao<T>> {
    this.enviando.set(true);
    try {
      const resposta = await firstValueFrom(enviar(corpo, chave.contexto()));
      if (geracao !== this.geracao()) return superado();
      return this.concluirPasso(resposta, corpo, chave);
    } finally {
      if (geracao === this.geracao()) this.enviando.set(false);
    }
  }

  private concluirPasso<T>(
    resposta: ApiResult<T>,
    corpo: unknown,
    chave: ChaveRetida,
  ): ResultadoDaGravacao<T> {
    chave.concluir(resposta, corpo);
    if (isApiOk(resposta) && this.sequencia !== null) {
      const recurso = this.recursoPendente();
      if (recurso !== null) this.sequencia.partes.push(recurso);
    }
    if (!chave.pendente) this.limparPendencia();
    return isApiOk(resposta)
      ? { ok: true, dados: resposta.data }
      : { ok: false, problem: resposta.problem, inconclusiva: chave.pendente };
  }

  private limparPendencia(): void {
    this.repeticao = null;
    this.recursoPendente.set(null);
    this.passoDaGravacaoPendente.set(null);
  }

  private resultadoDa<T>(chave: ChaveDeSubstituicao, result: ApiResult<T>): ResultadoDaGravacao<T> {
    if (isApiOk(result)) {
      chave.renovar();
      return { ok: true, dados: result.data };
    }
    return { ok: false, problem: result.problem, inconclusiva: chave.recusada(result) };
  }

  /** Remoção sem `Idempotency-Key`: repetir encontra o recurso já removido. */
  async remover(enviar: EnvioDoPedido<void>): Promise<ResultadoDaGravacao<void>> {
    const geracao = this.geracao();
    const result = await firstValueFrom(enviar(this.contextoDa()));

    if (geracao !== this.geracao()) return superado();
    return isApiOk(result)
      ? { ok: true, dados: undefined }
      : { ok: false, problem: result.problem, inconclusiva: false };
  }

  async gravarRetida<T = void>(
    operacao: OperacaoRetida,
    enviar: EnvioDoPedido<T>,
  ): Promise<ResultadoDaGravacao<T>> {
    const geracao = this.geracao();
    const chave = this.retidas[operacao];
    const result = await firstValueFrom(enviar(this.contextoDa(chave.contexto())));

    if (geracao !== this.geracao()) return superado();
    chave.concluir(result);
    return isApiOk(result)
      ? { ok: true, dados: result.data }
      : { ok: false, problem: result.problem, inconclusiva: chave.pendente };
  }

  retidaPendente(operacao: OperacaoRetida): boolean {
    return this.retidas[operacao].pendente;
  }

  /**
   * Esquece o cadastro acompanhado. A criação perde a pendência; a confirmação do edital só
   * ganha chave nova e mantém a pendência, que é de quem a registrou.
   */
  descartar(): void {
    this.numeroDaGeracao.update((n) => n + 1);
    this.limparPendencia();
    this.partesGravadasAntesDaPendencia.set([]);
    this.encerrarSequencia();
    this.enviando.set(false);
    this.chaves.forEach((chave) => chave.renovar());
    this.retidas.criacao.descartar({ esquecerPendente: true });
    this.retidas.confirmacaoDoEdital.descartar({ esquecerPendente: false });
  }

  ngOnDestroy(): void {
    this.descartar();
  }

  /** Ponto comum do contexto HTTP de toda gravação: o que valer para os pedidos entra aqui. */
  private contextoDa(contexto: HttpContext = new HttpContext()): HttpContext {
    return contexto;
  }

  private chaveDe(recurso: RecursoDoProcesso): ChaveDeSubstituicao {
    let chave = this.chaves.get(recurso);
    if (chave === undefined) {
      chave = new ChaveDeSubstituicao();
      this.chaves.set(recurso, chave);
    }
    return chave;
  }
}

function superado(): ResultadoDaGravacao<never> {
  return { ok: false, problem: SUPERADO, inconclusiva: false };
}

function semResposta(): ResultadoDaGravacao<never> {
  return { ok: false, problem: GRAVACAO_SEM_RESPOSTA, inconclusiva: false };
}
