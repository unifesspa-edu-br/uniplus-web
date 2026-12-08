import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  ChaveDeSubstituicao,
  isApiOk,
  type ApiFailure,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import { RetificacaoDoProcessoApi, type PedidoDeRetificacao } from '@uniplus/shared-data/selecao';

export type EstadoDoEnvioDaRetificacao =
  | { readonly estado: 'parado' }
  | { readonly estado: 'enviando' }
  | {
      readonly estado: 'naoConfirmado';
      readonly titulo: string;
      readonly detalhe: string | undefined;
      readonly codigo: string;
    }
  | { readonly estado: 'versaoMudou'; readonly falha: ApiFailure }
  | { readonly estado: 'recusado'; readonly problema: ProblemDetails }
  | { readonly estado: 'concluido'; readonly etag: string | null };

interface EnvioGuardado {
  readonly processoSeletivoId: string;
  readonly pedido: PedidoDeRetificacao;
  readonly etag: string;
}

@Injectable()
export class EnvioDaRetificacao {
  private readonly api = inject(RetificacaoDoProcessoApi);
  private readonly chave = new ChaveDeSubstituicao();
  private readonly estadoInterno = signal<EstadoDoEnvioDaRetificacao>({ estado: 'parado' });
  private envioGuardado: EnvioGuardado | null = null;
  private geracao = 0;

  readonly estado = this.estadoInterno.asReadonly();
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
    await this.executar(this.envioGuardado);
  }

  async repetir(): Promise<void> {
    if (this.estado().estado !== 'naoConfirmado' || this.envioGuardado === null) return;
    await this.executar(this.envioGuardado);
  }

  reiniciar(): void {
    this.geracao++;
    this.envioGuardado = null;
    this.chave.renovar();
    this.estadoInterno.set({ estado: 'parado' });
  }

  private async executar(envio: EnvioGuardado): Promise<void> {
    const geracao = ++this.geracao;
    this.estadoInterno.set({ estado: 'enviando' });
    const contexto = this.chave.contextoPara(envio.pedido);
    const resposta = await firstValueFrom(
      this.api.retificar(envio.processoSeletivoId, envio.pedido, envio.etag, contexto),
    );
    if (geracao !== this.geracao) return;
    if (!isApiOk(resposta)) return this.tratarFalha(resposta);
    this.chave.renovar();
    this.envioGuardado = null;
    this.estadoInterno.set({ estado: 'concluido', etag: resposta.headers.get('ETag') });
  }

  private tratarFalha(falha: ApiFailure): void {
    if (this.chave.recusada(falha)) {
      this.estadoInterno.set(falhaNaoConfirmada(falha.problem));
      return;
    }
    this.envioGuardado = null;
    this.estadoInterno.set(
      falha.problem.status === 412
        ? { estado: 'versaoMudou', falha }
        : { estado: 'recusado', problema: falha.problem },
    );
  }
}

function falhaNaoConfirmada(problema: ProblemDetails): EstadoDoEnvioDaRetificacao {
  return {
    estado: 'naoConfirmado',
    titulo: problema.title,
    detalhe: problema.detail,
    codigo: problema.code,
  };
}
