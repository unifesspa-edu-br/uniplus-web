import { HttpErrorResponse, type HttpRequest } from '@angular/common/http';
import { type MonoTypeOperatorFunction, identity, throwError, timeout } from 'rxjs';

const PRAZO_SEM_RESPOSTA_MS = 60_000;

/** A leitura fica de fora: a pessoa pode pedi-la de novo sem risco de repetir uma operação. */
const METODOS_COM_PRAZO: readonly string[] = ['POST', 'PUT', 'PATCH', 'DELETE'];

/** Diz se o método é de envio: a API pode ter gravado o pedido mesmo sem resposta. */
export function ehMetodoDeEnvio(method: string): boolean {
  return METODOS_COM_PRAZO.includes(method);
}

/**
 * Encerra o envio que fica 60 segundos sem nenhum sinal do servidor com o mesmo erro da queda da
 * rede, de status 0: o servidor pode ter executado o pedido. Todo evento reinicia o prazo, para o
 * arquivo que avança devagar não ser interrompido.
 *
 * O prazo é `each`, e não `first`, porque o Angular emite `HttpEventType.Sent` assim que manda o
 * pedido, e esse evento bastaria para cumprir o `first`.
 */
export function comPrazoSemResposta<T>({
  method,
  url,
}: Pick<HttpRequest<unknown>, 'method' | 'url'>): MonoTypeOperatorFunction<T> {
  if (!ehMetodoDeEnvio(method)) return identity;
  const semResposta = () => new HttpErrorResponse({ status: 0, url });
  return timeout({ each: PRAZO_SEM_RESPOSTA_MS, with: () => throwError(semResposta) });
}
