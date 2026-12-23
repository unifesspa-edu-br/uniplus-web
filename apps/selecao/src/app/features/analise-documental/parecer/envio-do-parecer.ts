import { Injectable, computed, inject, signal } from '@angular/core';
import {
  ParecerDaBancaApi,
  type LocalDaBancaDeAvaliacao,
  type PedidoDeParecerDto,
} from '@uniplus/shared-data/selecao';

import { PedidoIncerto } from '../../../envio-de-comando/pedido-incerto';

export interface ParecerAEnviar {
  readonly local: LocalDaBancaDeAvaliacao;
  readonly avaliacaoId: string;
  /** A versão do cadastro que a pessoa estava vendo. */
  readonly etag: string;
  readonly pedido: PedidoDeParecerDto;
}

export type DesfechoDoEnvio = 'registrado' | 'recusado' | 'sem-confirmacao';

/** O envio do parecer: um por vez, repetido com a mesma chave enquanto não houver confirmação. */
@Injectable()
export class EnvioDoParecer {
  private readonly api = inject(ParecerDaBancaApi);
  private readonly pedido = new PedidoIncerto<ParecerAEnviar>(() => 'parecer');
  private readonly ultimo = signal<ParecerAEnviar | null>(null);
  private geracao = 0;
  readonly enviando = this.pedido.envio.enviando;
  readonly recusa = this.pedido.envio.recusa;
  readonly semConfirmacao = this.pedido.retido;
  readonly enviado = computed(() => this.ultimo()?.pedido ?? null);

  /** `null` quando não há desfecho a mostrar: já havia um envio em curso, ou o cadastro mudou. */
  async enviar(parecer: ParecerAEnviar): Promise<DesfechoDoEnvio | null> {
    if (this.enviando()) return null;
    const geracao = this.geracao;
    this.ultimo.set(parecer);
    const aceito = await this.pedido.enviar(parecer, parecer, (contexto) =>
      this.api.registrar(parecer.local, parecer.avaliacaoId, parecer, contexto),
    );
    if (geracao !== this.geracao) return null;
    if (this.pedido.envio.incerta()) return 'sem-confirmacao';
    return aceito ? 'registrado' : 'recusado';
  }

  descartar(): void {
    this.geracao += 1;
    this.ultimo.set(null);
    this.pedido.descartar();
  }
}
