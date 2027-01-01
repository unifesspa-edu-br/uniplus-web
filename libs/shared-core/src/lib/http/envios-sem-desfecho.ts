import type { HttpRequest } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { IDEMPOTENCY_KEY_TOKEN } from './idempotency-token';
import { ehMetodoDeEnvio } from './prazo-sem-resposta';

/**
 * Como um envio é reconhecido enquanto está sem desfecho: pela chave de idempotência ou, sem ela,
 * pelo método com o endereço. `null` para o que não é envio nem traz chave.
 */
export function identificacaoDoEnvio(
  req: Pick<HttpRequest<unknown>, 'method' | 'url' | 'context'>,
): string | null {
  const chave = req.context.get(IDEMPOTENCY_KEY_TOKEN);
  if (chave !== null) return chave;
  return ehMetodoDeEnvio(req.method) ? `${req.method} ${req.url}` : null;
}

/**
 * As identificações dos envios que já saíram e continuam sem desfecho definitivo. Fica só na
 * memória da aba: reconhece a repetição de um envio sem confirmação quando a renovação do acesso
 * não responde e o pedido repetido nem chega a sair.
 */
@Injectable({ providedIn: 'root' })
export class EnviosSemDesfecho {
  private readonly envios = new Set<string>();

  /** O envio com esta identificação saiu: até a resposta definitiva, pode ter sido gravado. */
  registrar(identificacao: string): void {
    this.envios.add(identificacao);
  }

  /** A resposta foi definitiva: o envio terminou. */
  concluir(identificacao: string): void {
    this.envios.delete(identificacao);
  }

  /** O envio com esta identificação já saiu e continua sem desfecho. */
  semDesfecho(identificacao: string): boolean {
    return this.envios.has(identificacao);
  }
}
