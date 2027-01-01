import {
  HttpErrorResponse,
  HttpEvent,
  HttpHeaders,
  HttpInterceptorFn,
  HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';
import { ApiResult, apiFailure, apiOk } from './api-result';
import { EnviosSemDesfecho, identificacaoDoEnvio } from './envios-sem-desfecho';
import { deveRotacionarIdempotencyKey } from './idempotency';
import { IDEMPOTENCY_KEY_TOKEN } from './idempotency-token';
import { synthesizeOrParseProblem } from './leitura-do-problema';
import { comPrazoSemResposta } from './prazo-sem-resposta';
import type { ProblemDetails } from './problem-details';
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
 * 7. Anota em `EnviosSemDesfecho` a chave de idempotência do envio que sai, e
 *    a retira quando a resposta é definitiva: sucesso ou recusa que troca a
 *    chave.
 *
 * O interceptor não loga `problem.detail` nem `errors[].message` — esses
 * campos podem conter PII residual e a invariante LGPD é nunca emiti-los
 * em logs.
 */
export const apiResultInterceptor: HttpInterceptorFn = (req, next) => {
  const requestWithHeaders = appendContextHeaders(req);
  const envios = inject(EnviosSemDesfecho);
  const envio = identificacaoDoEnvio(req);
  if (envio !== null) envios.registrar(envio);

  return next(requestWithHeaders).pipe(
    comPrazoSemResposta(req),
    map((evento) => envelopeSuccess(evento, envio, envios)),
    catchError((erro) => envelopeFailure(erro, envio, envios)),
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

function envelopeSuccess(
  event: HttpEvent<unknown>,
  envio: string | null,
  envios: EnviosSemDesfecho,
): HttpEvent<unknown> {
  if (!(event instanceof HttpResponse)) {
    return event;
  }
  if (envio !== null) envios.concluir(envio);
  const envelope: ApiResult<unknown> = apiOk(event.body, event.status, event.headers);
  return event.clone({ body: envelope });
}

function envelopeFailure(
  error: unknown,
  envio: string | null,
  envios: EnviosSemDesfecho,
): Observable<HttpEvent<unknown>> {
  if (!(error instanceof HttpErrorResponse)) {
    throw error;
  }
  const problem = synthesizeOrParseProblem(error);
  if (envio !== null && deveRotacionarIdempotencyKey(problem)) envios.concluir(envio);
  return of(respostaComFalha(error, problem));
}

function respostaComFalha(
  error: HttpErrorResponse,
  problem: ProblemDetails,
): HttpResponse<ApiResult<unknown>> {
  const headers = error.headers ?? new HttpHeaders();
  return new HttpResponse({
    body: apiFailure(problem, error.status, headers),
    status: error.status,
    statusText: error.statusText,
    headers,
    url: error.url ?? undefined,
  });
}
