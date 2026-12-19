import type { HttpContext } from '@angular/common/http';
import { computed, signal } from '@angular/core';
import type { Observable } from 'rxjs';
import {
  ChaveDeSubstituicao,
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  comChave,
  type ApiResult,
  type ProblemDetails,
} from '@uniplus/shared-core/http';

/**
 * A recusa de um comando. `problema` é `null` quando nem resposta houve; `incerta` diz que o
 * servidor pode ter executado o comando mesmo sem confirmar (rede, erro do servidor).
 */
export interface RecusaDoComando {
  readonly problema: ProblemDetails | null;
  readonly incerta: boolean;
}

/**
 * O envio de um comando da composição por um diálogo: um envio por vez, sob uma chave de
 * idempotência que só muda quando o comando muda ou termina. Cada diálogo individual e o
 * deferimento em conjunto têm o seu, criados no escopo da página, para que uma tentativa incerta
 * de um não vença a de outro e sobreviva à troca do diálogo. A recusa por falta de permissão (403)
 * fica na tela, em vez de levar a pessoa à página de acesso negado.
 */
export class EnvioDoComando {
  private chave = new ChaveDeSubstituicao();
  private geracao = 0;

  readonly enviando = signal(false);
  readonly recusa = signal<RecusaDoComando | null>(null);
  /** O servidor pode ter executado o comando sem confirmar: o pedido não muda até a repetição. */
  readonly incerta = computed(() => this.recusa()?.incerta ?? false);

  /** Devolve `true` quando a API aceitou o comando. */
  async enviar<T>(
    corpo: unknown,
    chamar: (contexto: HttpContext) => Observable<ApiResult<T>>,
  ): Promise<boolean> {
    if (this.enviando()) return false;
    const geracao = this.geracao;
    const chave = this.chave;
    this.enviando.set(true);
    this.recusa.set(null);
    try {
      return await this.executar(corpo, chamar, geracao, chave);
    } finally {
      if (geracao === this.geracao) this.enviando.set(false);
    }
  }

  /** Começa um comando novo: esquece a recusa e a chave da tentativa anterior. */
  recomecar(): void {
    this.geracao++;
    this.chave = new ChaveDeSubstituicao();
    this.recusa.set(null);
    this.enviando.set(false);
  }

  private async executar<T>(
    corpo: unknown,
    chamar: (contexto: HttpContext) => Observable<ApiResult<T>>,
    geracao: number,
    chave: ChaveDeSubstituicao,
  ): Promise<boolean> {
    try {
      const resposta = await this.tentar(corpo, chamar, chave);
      return geracao === this.geracao && this.concluir(resposta);
    } catch {
      if (geracao === this.geracao) this.recusa.set({ problema: null, incerta: true });
      return false;
    }
  }

  private tentar<T>(
    corpo: unknown,
    chamar: (contexto: HttpContext) => Observable<ApiResult<T>>,
    chave: ChaveDeSubstituicao,
  ): ReturnType<typeof comChave<T>> {
    return comChave(chave, corpo, (contexto) =>
      chamar(contexto.set(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA, true)),
    );
  }

  private concluir(resposta: Awaited<ReturnType<typeof comChave>>): boolean {
    const resultado = resposta.resultado;
    if (resultado.ok) return true;
    this.recusa.set({ problema: resultado.problem, incerta: resposta.inconclusiva });
    return false;
  }
}
