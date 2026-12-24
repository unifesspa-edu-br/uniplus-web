import { computed, signal } from '@angular/core';
import type { HttpContext } from '@angular/common/http';
import type { ApiResult } from './api-result';
import type { Observable } from 'rxjs';
import { EnvioDoComando } from './envio-do-comando';

export function avisoDoPedidoAnterior(identificacao: string): string {
  return `Este é o envio anterior, sem confirmação (${identificacao}). Repita-o para saber o resultado.`;
}

/**
 * O pedido que um diálogo retoma quando é fechado durante o envio. Quando a tela só precisa do
 * desfecho do envio, há o `EnvioComDesfecho`.
 */
export class PedidoIncerto<T> {
  readonly envio = new EnvioDoComando();
  private readonly guardado = signal<T | null>(null);
  private readonly retomada = signal(false);
  readonly aceitaSemDono = computed(
    () => this.retomada() && !this.envio.enviando() && this.envio.recusa() === null,
  );
  readonly pendente = computed(() =>
    this.envio.enviando() || this.envio.incerta() ? this.guardado() : null,
  );
  readonly retido = computed(() => (this.envio.incerta() ? this.guardado() : null));
  readonly aviso = computed(() => {
    const retido = this.retido();
    return retido === null ? '' : avisoDoPedidoAnterior(this.identificar(retido));
  });

  constructor(private readonly identificar: (retido: T) => string) {}

  async enviar<R>(
    retido: T,
    corpo: unknown,
    chamar: (contexto: HttpContext) => Observable<ApiResult<R>>,
  ): Promise<boolean> {
    if (this.envio.enviando()) return false;
    this.guardado.set(retido);
    const aceito = await this.envio.enviar(corpo, chamar);
    if (!this.envio.incerta() && !this.envio.enviando()) this.guardado.set(null);
    return aceito;
  }

  reabrir(restaurar: (retido: T) => void, limpar: () => void): void {
    const retido = this.pendente();
    this.retomada.set(retido !== null && this.envio.enviando());
    if (retido !== null) restaurar(retido);
    else {
      limpar();
      this.guardado.set(null);
      this.envio.recomecar();
    }
  }

  descartar(): void {
    this.retomada.set(false);
    this.guardado.set(null);
    this.envio.recomecar();
  }
}
