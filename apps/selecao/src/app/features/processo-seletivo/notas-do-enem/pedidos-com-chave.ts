import type { ApiResult } from '@uniplus/shared-core/http';
import { ChaveRetida } from '../wizard/shared/gravacao/chave-retida';

/** Sobrevive à troca de card, pois dois pedidos com a mesma chave disputariam o que fazer com ela. */
export class PedidosComChave {
  private readonly chaves = new Map<string, ChaveRetida>();
  private readonly pedidosEmAndamento = new Set<string>();

  chaveDe(pedido: string): ChaveRetida {
    const existente = this.chaves.get(pedido);
    if (existente !== undefined) return existente;
    const chave = new ChaveRetida();
    this.chaves.set(pedido, chave);
    return chave;
  }

  iniciar(pedido: string): boolean {
    if (this.emAndamento(pedido)) return false;
    this.pedidosEmAndamento.add(pedido);
    return true;
  }

  concluir(pedido: string, resultado: ApiResult<unknown>, corpo?: unknown): void {
    const chave = this.chaveDe(pedido);
    chave.concluir(resultado, corpo);
    if (!chave.pendente) this.chaves.delete(pedido);
    this.liberar(pedido);
  }

  liberar(pedido: string): void {
    this.pedidosEmAndamento.delete(pedido);
  }

  emAndamento(pedido: string): boolean {
    return this.pedidosEmAndamento.has(pedido);
  }
}
