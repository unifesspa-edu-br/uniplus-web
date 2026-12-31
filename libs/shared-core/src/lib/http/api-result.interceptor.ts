import {
  HttpErrorResponse,
  HttpEvent,
  HttpHeaders,
  HttpInterceptorFn,
  HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { catchError, map, Observable, of } from 'rxjs';
import { ApiResult, apiFailure, apiOk } from './api-result';
import { IDEMPOTENCY_KEY_TOKEN } from './idempotency-token';
import { synthesizeOrParseProblem } from './leitura-do-problema';
import { comPrazoSemResposta } from './prazo-sem-resposta';
import { VENDOR_MIME_TOKEN, buildVendorMimeAccept } from './vendor-mime';

/**
 * Interceptor consolidado (ADR-0011 + ADR-0012 + ADR-0014). Em uma única
 * passada:
 *
 * 1. Se a requisição declarou versão via `withVendorMime(...)`, injeta o header
 *    `Accept: application/vnd.uniplus.<resource>.v<N>+json` (ADR-0028).
 * 2. Se a requisição declarou idempotência via `withIdempotencyKey(...)`,
 *    injeta o header `Idempotency-Key: <value>` (ADR-0014; consumido pela
 *    ADR-0027 do `uniplus-api`).
 * 3. Em respostas 2xx, envelopa o body em `ApiResult.ok`.
 * 4. Em respostas 4xx/5xx com `application/problem+json`, parseia o
 *    `ProblemDetails` e emite `ApiResult.fail` — sem propagar erro.
 * 5. Em falhas de conexão (status 0) e no envio que passa do prazo sem sinal do
 *    servidor (`comPrazoSemResposta`), sintetiza `ProblemDetails` com
 *    `code: uniplus.client.network_error`.
 * 6. Em respostas de erro com body fora do contrato, sintetiza
 *    `code: uniplus.client.unexpected_response`.
 *
 * O interceptor não loga `problem.detail` nem `errors[].message` — esses
 * campos podem conter PII residual e a invariante LGPD é nunca emiti-los
 * em logs.
 */
export const apiResultInterceptor: HttpInterceptorFn = (req, next) => {
  const requestWithHeaders = appendContextHeaders(req);

  return next(requestWithHeaders).pipe(
    comPrazoSemResposta(req),
    map(envelopeSuccess),
    catchError(envelopeFailure),
  );
};

/**
 * Lê tokens declarados no `HttpContext` e anexa headers correspondentes.
 * Mantém o pattern simétrico — vendor MIME e idempotência saem do mesmo
 * leitor de contexto (ADR-0014).
 */
function appendContextHeaders(req: HttpRequest<unknown>): HttpRequest<unknown> {
  const headers = { ...cabecalhoDeVendorMime(req), ...cabecalhoDeIdempotencia(req) };
  return Object.keys(headers).length === 0 ? req : req.clone({ setHeaders: headers });
}

function cabecalhoDeVendorMime(req: HttpRequest<unknown>): Record<string, string> {
  const vendorMime = req.context.get(VENDOR_MIME_TOKEN);
  return vendorMime
    ? { Accept: buildVendorMimeAccept(vendorMime.resource, vendorMime.version) }
    : {};
}

function cabecalhoDeIdempotencia(req: HttpRequest<unknown>): Record<string, string> {
  const idempotencyKey = req.context.get(IDEMPOTENCY_KEY_TOKEN);
  return idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {};
}

function envelopeSuccess(event: HttpEvent<unknown>): HttpEvent<unknown> {
  if (!(event instanceof HttpResponse)) {
    return event;
  }
  const envelope: ApiResult<unknown> = apiOk(event.body, event.status, event.headers);
  return event.clone({ body: envelope });
}

function envelopeFailure(error: unknown): Observable<HttpEvent<unknown>> {
  if (!(error instanceof HttpErrorResponse)) {
    throw error;
  }
  return of(respostaComFalha(error));
}

function respostaComFalha(error: HttpErrorResponse): HttpResponse<ApiResult<unknown>> {
  const headers = error.headers ?? new HttpHeaders();
  return new HttpResponse({
    body: apiFailure(synthesizeOrParseProblem(error), error.status, headers),
    status: error.status,
    statusText: error.statusText,
    headers,
    url: error.url ?? undefined,
  });
}
