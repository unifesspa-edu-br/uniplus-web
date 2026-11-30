import { HttpInterceptorFn } from '@angular/common/http';
import { finalize } from 'rxjs';

export class SinalDeRequisicoes {
  private readonly ativas = new Set<string>();
  private readonly aguardando = new Map<string, () => void>();

  readonly interceptar: HttpInterceptorFn = (pedido, proximo) => {
    const rota = pedido.urlWithParams;
    this.ativas.add(rota);
    this.aguardando.get(rota)?.();
    this.aguardando.delete(rota);
    return proximo(pedido).pipe(finalize(() => this.ativas.delete(rota)));
  };

  async aguardar(rota: string): Promise<void> {
    if (!this.ativas.has(rota)) {
      await new Promise<void>((resolver) => this.aguardando.set(rota, resolver));
    }
  }
}
