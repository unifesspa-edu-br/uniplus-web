import type { HttpContext } from '@angular/common/http';
import { computed, signal } from '@angular/core';
import { tap, type Observable } from 'rxjs';

import type { ApiResult } from './api-result';
import type { RecusaDoComando } from './envio-do-comando';
import { PedidoIncerto } from './pedido-incerto';

export type DesfechoDoComando = 'aceito' | 'recusado' | 'sem-confirmacao';

export interface OperacaoEnviada<T, R> {
  readonly chamar: (comando: T, contexto: HttpContext) => Observable<ApiResult<R>>;
  /** Como o aviso de envio sem confirmação identifica o comando. */
  readonly identificar: (comando: T) => string;
  /**
   * O que distingue um comando do outro na chave de idempotência, quando não é o próprio comando:
   * o que vai no corpo e os identificadores que vão no endereço.
   */
  readonly conteudoDaChave?: (comando: T) => unknown;
}

/** O que a tela mostra do comando sem confirmação, e a recusa do último envio. */
interface EmTela<T> {
  readonly comando: T | null;
  readonly aviso: string;
  readonly recusa: RecusaDoComando | null;
}

const NADA_EM_TELA: EmTela<never> = { comando: null, aviso: '', recusa: null };

/**
 * Um envio por vez, com o desfecho dele. A repetição usa a mesma chave quando a tela reenvia
 * `semConfirmacao()`; até lá a tela não oferece outro comando, que trocaria a chave e perderia o
 * pendente. Precisa viver enquanto a repetição for possível. Quem guarda o comando e monta o aviso
 * é o `PedidoIncerto`, usado direto pelo diálogo que retoma o pedido fechado durante o envio.
 */
export class EnvioComDesfecho<T, R> {
  private readonly pedido = new PedidoIncerto<T>((comando) => this.operacao.identificar(comando));
  private readonly antesDoEnvio = signal<EmTela<T>>(NADA_EM_TELA);
  private readonly ultimo = signal<T | null>(null);
  private geracao = 0;
  readonly enviando = this.pedido.envio.enviando.asReadonly();
  private readonly atual = computed<EmTela<T>>(() => ({
    comando: this.pedido.retido(),
    aviso: this.pedido.aviso(),
    recusa: this.pedido.envio.recusa(),
  }));
  /** Durante a repetição, segue o que deixou o comando sem confirmação. */
  private readonly emTela = computed(() => (this.enviando() ? this.antesDoEnvio() : this.atual()));
  readonly recusa = computed(() => this.emTela().recusa);
  readonly semConfirmacao = computed(() => this.emTela().comando);
  readonly aviso = computed(() => this.emTela().aviso);
  /** O último comando enviado, que as recusas apontam por posição. */
  readonly enviado = this.ultimo.asReadonly();
  private readonly ultimaResposta = signal<R | null>(null);
  /** O que a API respondeu ao último comando aceito; nulo depois de uma recusa. */
  readonly resposta = this.ultimaResposta.asReadonly();

  constructor(private readonly operacao: OperacaoEnviada<T, R>) {}

  /** `null` quando não há desfecho a mostrar: já havia um envio em curso, ou houve descarte. */
  async enviar(comando: T): Promise<DesfechoDoComando | null> {
    if (this.enviando()) return null;
    const geracao = this.geracao;
    // Só a repetição mantém algo em tela: a recusa definitiva sai assim que se envia de novo.
    this.antesDoEnvio.set(this.pedido.retido() === null ? NADA_EM_TELA : this.atual());
    this.ultimo.set(comando);
    const chave = this.operacao.conteudoDaChave?.(comando) ?? comando;
    const aceito = await this.pedido.enviar(comando, chave, (contexto) =>
      this.chamarEGuardar(comando, geracao, contexto),
    );
    return geracao === this.geracao ? this.desfecho(aceito) : null;
  }

  /** O que estava em tela mudou: a resposta que ainda chegar já não é dele. */
  descartar(): void {
    this.geracao += 1;
    this.ultimo.set(null);
    this.ultimaResposta.set(null);
    this.antesDoEnvio.set(NADA_EM_TELA);
    this.pedido.descartar();
  }

  private chamarEGuardar(
    comando: T,
    geracao: number,
    contexto: HttpContext,
  ): Observable<ApiResult<R>> {
    return this.operacao
      .chamar(comando, contexto)
      .pipe(tap((resultado) => this.guardarResposta(resultado, geracao)));
  }

  /** A resposta que chega depois de um descarte não é do que está em tela. */
  private guardarResposta(resultado: ApiResult<R>, geracao: number): void {
    if (geracao !== this.geracao) return;
    this.ultimaResposta.set(resultado.ok ? resultado.data : null);
  }

  private desfecho(aceito: boolean): DesfechoDoComando {
    if (this.pedido.envio.incerta()) return 'sem-confirmacao';
    return aceito ? 'aceito' : 'recusado';
  }
}
