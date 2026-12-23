import type { HttpContext } from '@angular/common/http';
import { signal } from '@angular/core';
import type { ApiResult } from '@uniplus/shared-core/http';
import type { Observable } from 'rxjs';

import { PedidoIncerto } from '../../../envio-de-comando/pedido-incerto';
import type { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';

export type DesfechoDoComando = 'aceito' | 'recusado' | 'sem-confirmacao';

/** O cadastro em tela e a versão dele, como vão em um comando; nulo antes da leitura. */
export function cadastroDoComando(leitura: LeituraDoCadastro) {
  const emTela = leitura.emTela();
  return emTela ? { ...emTela, etag: leitura.etag() } : null;
}

/**
 * Um comando sobre o cadastro: um envio por vez, repetido com a mesma chave enquanto não houver
 * confirmação.
 */
export class ComandoSobreOCadastro<T> {
  private readonly pedido = new PedidoIncerto<T>(() => 'pré-análise');
  private readonly ultimo = signal<T | null>(null);
  private geracao = 0;
  readonly enviando = this.pedido.envio.enviando;
  readonly recusa = this.pedido.envio.recusa;
  readonly semConfirmacao = this.pedido.retido;
  /** O último comando enviado, que as recusas apontam por posição. */
  readonly enviado = this.ultimo.asReadonly();

  constructor(
    private readonly chamar: (comando: T, contexto: HttpContext) => Observable<ApiResult<unknown>>,
  ) {}

  /** `null` quando não há desfecho a mostrar: já havia um envio em curso, ou o cadastro mudou. */
  async enviar(comando: T): Promise<DesfechoDoComando | null> {
    if (this.enviando()) return null;
    const geracao = this.geracao;
    this.ultimo.set(comando);
    const aceito = await this.pedido.enviar(comando, comando, (contexto) =>
      this.chamar(comando, contexto),
    );
    if (geracao !== this.geracao) return null;
    if (this.pedido.envio.incerta()) return 'sem-confirmacao';
    return aceito ? 'aceito' : 'recusado';
  }

  descartar(): void {
    this.geracao += 1;
    this.ultimo.set(null);
    this.pedido.descartar();
  }
}
