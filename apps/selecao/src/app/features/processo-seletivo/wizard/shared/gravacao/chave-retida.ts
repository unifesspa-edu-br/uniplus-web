import { HttpContext } from '@angular/common/http';
import { ApiResult, isApiOk, proximaChave } from '@uniplus/shared-core/http';
import { idempotencyKey, withIdempotencyKey } from '@uniplus/shared-core/idempotency';

/**
 * Resposta inconclusiva preserva a chave e o corpo, pois o servidor pode ter executado
 * o pedido e a repetição precisa representar a mesma operação.
 */
export class ChaveRetida {
  private chave = idempotencyKey.create();
  private retida = false;
  private corpoGuardado: unknown;

  get corpoPendente(): unknown {
    return this.corpoGuardado;
  }

  get pendente(): boolean {
    return this.retida;
  }

  contexto(): HttpContext {
    return withIdempotencyKey(this.chave);
  }

  concluir(result: ApiResult<unknown>, corpo?: unknown): void {
    if (isApiOk(result)) {
      this.chave = idempotencyKey.create();
      this.retida = false;
      this.corpoGuardado = undefined;
      return;
    }
    const anterior = this.chave;
    this.chave = proximaChave(anterior, result);
    this.retida = this.chave === anterior;
    this.corpoGuardado = this.retida ? structuredClone(corpo) : undefined;
  }

  descartar({ esquecerPendente }: { readonly esquecerPendente: boolean }): void {
    this.chave = idempotencyKey.create();
    if (esquecerPendente) {
      this.retida = false;
      this.corpoGuardado = undefined;
    }
  }
}
