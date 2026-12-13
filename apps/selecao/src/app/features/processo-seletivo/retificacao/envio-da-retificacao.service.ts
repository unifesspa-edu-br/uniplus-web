import { Injectable, computed, inject, signal } from '@angular/core';
import {
  ChaveDeSubstituicao,
  comChave,
  isApiOk,
  type ApiFailure,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import { RetificacaoDoProcessoApi, type PedidoDeRetificacao } from '@uniplus/shared-data/selecao';

import type { FalhaDaPublicacao } from './falha-local-da-retificacao';

export type EstadoDoEnvioDaRetificacao =
  | { readonly estado: 'parado' }
  | { readonly estado: 'enviando' }
  | {
      readonly estado: 'naoConfirmado';
      readonly problema: ProblemDetails;
    }
  | {
      readonly estado: 'versaoMudou';
      readonly problema: ProblemDetails;
      readonly pedido: PedidoDeRetificacao;
    }
  | {
      readonly estado: 'recusado';
      readonly problema: FalhaDaPublicacao;
      readonly pedido: PedidoDeRetificacao;
    }
  | { readonly estado: 'concluido'; readonly etag: string | null };

interface EnvioGuardado {
  readonly processoSeletivoId: string;
  readonly pedido: PedidoDeRetificacao;
  readonly etag: string;
}

@Injectable()
export class EnvioDaRetificacao {
  private readonly api = inject(RetificacaoDoProcessoApi);
  private chave = new ChaveDeSubstituicao();
  private readonly estadoInterno = signal<EstadoDoEnvioDaRetificacao>({ estado: 'parado' });
  private envioGuardado: EnvioGuardado | null = null;
  private geracao = 0;

  readonly estado = this.estadoInterno.asReadonly();
  readonly documentoEnviado = signal<PedidoDeRetificacao['configuracao'] | null>(null);
  readonly bloqueiaEdicao = computed(() => {
    const estado = this.estado().estado;
    return estado === 'enviando' || estado === 'naoConfirmado';
  });

  async enviar(
    processoSeletivoId: string,
    pedido: PedidoDeRetificacao,
    etag: string,
  ): Promise<void> {
    if (this.bloqueiaEdicao()) return;
    this.envioGuardado = { processoSeletivoId, pedido: structuredClone(pedido), etag };
    this.documentoEnviado.set(this.envioGuardado.pedido.configuracao);
    await this.executar(this.envioGuardado);
  }

  async repetir(): Promise<void> {
    if (this.estado().estado !== 'naoConfirmado' || this.envioGuardado === null) return;
    await this.executar(this.envioGuardado);
  }

  recusarConferencia(problema: FalhaDaPublicacao, pedido: PedidoDeRetificacao): void {
    this.documentoEnviado.set(pedido.configuracao);
    this.estadoInterno.set(
      !('origem' in problema) && problema.status === 412
        ? { estado: 'versaoMudou', problema, pedido }
        : { estado: 'recusado', problema, pedido },
    );
  }

  reiniciar(): void {
    this.geracao++;
    this.envioGuardado = null;
    this.documentoEnviado.set(null);
    this.chave = new ChaveDeSubstituicao();
    this.estadoInterno.set({ estado: 'parado' });
  }

  private async executar(envio: EnvioGuardado): Promise<void> {
    const geracao = ++this.geracao;
    this.estadoInterno.set({ estado: 'enviando' });
    const { resultado: resposta, inconclusiva } = await comChave(
      this.chave,
      envio.pedido,
      (contexto) =>
        this.api.retificar(envio.processoSeletivoId, envio.pedido, envio.etag, contexto),
    );
    if (geracao !== this.geracao) return;
    if (!isApiOk(resposta)) return this.tratarFalha(resposta, inconclusiva, envio.pedido);
    this.envioGuardado = null;
    this.estadoInterno.set({ estado: 'concluido', etag: resposta.headers.get('ETag') });
  }

  private tratarFalha(falha: ApiFailure, inconclusiva: boolean, pedido: PedidoDeRetificacao): void {
    if (inconclusiva) {
      this.estadoInterno.set({ estado: 'naoConfirmado', problema: falha.problem });
      return;
    }
    this.envioGuardado = null;
    this.estadoInterno.set(
      versaoMudou(falha.problem)
        ? { estado: 'versaoMudou', problema: falha.problem, pedido }
        : { estado: 'recusado', problema: falha.problem, pedido },
    );
  }
}

function versaoMudou(problema: ProblemDetails): boolean {
  const codigos = [
    'uniplus.selecao.versao_configuracao.numero_duplicado',
    'uniplus.selecao.processo_seletivo.conflito_de_concorrencia',
    'uniplus.concorrencia.conflito',
  ];
  return problema.status === 412 || (problema.status === 409 && codigos.includes(problema.code));
}
