import {
  HttpEvent,
  HttpHandlerFn,
  HttpHeaders,
  HttpInterceptorFn,
  HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, catchError, defer, map, of, switchMap, throwError } from 'rxjs';
import {
  AUTH_ALLOWED_URLS,
  RenovacaoDoAcesso,
  RenovacaoSemResposta,
} from '@uniplus/shared-auth/bootstrap';
import {
  apiFailure,
  ehMetodoDeEnvio,
  EnviosSemDesfecho,
  identificacaoDoEnvio,
  pedidoNaoEnviado,
  problemaDeRede,
  type ProblemDetails,
} from '@uniplus/shared-core/http';

/** O acesso pronto para anexar ao pedido, ou a falha que o impediu de sair. */
type AcessoDoPedido =
  | { readonly token: string | undefined }
  | { readonly falha: HttpResponse<unknown> };

/**
 * Interceptor que anexa `Authorization: Bearer <token>` às requisições
 * destinadas a URLs da allowlist (`AUTH_ALLOWED_URLS`).
 *
 * Antes de anexar o token, pede à `RenovacaoDoAcesso` o acesso do pedido: ela o renova se está para
 * vencer e a pessoa agiu desde que foi emitido. Pedido automático não adia a sessão.
 *
 * Se o servidor de login não responder à renovação dentro do prazo, o pedido não sai: a consulta
 * recebe a falha de rede, e o envio recebe a falha do pedido não enviado — salvo quando a chave
 * de idempotência já saiu e segue sem desfecho, que mantém a dúvida daquele envio.
 *
 * Requisições para domínios fora da allowlist seguem sem o header,
 * evitando vazamento de credenciais.
 */
export const tokenInterceptor: HttpInterceptorFn = (req, next) => {
  const allowedUrls = inject(AUTH_ALLOWED_URLS);

  if (!isUrlAllowed(req, allowedUrls)) {
    return next(req);
  }
  const renovacao = inject(RenovacaoDoAcesso);
  const envios = inject(EnviosSemDesfecho);
  return defer(() => renovacao.acessoParaOPedido()).pipe(
    map((token): AcessoDoPedido => ({ token })),
    catchError((erro: unknown) => falhaDaRenovacao(req, erro, envios)),
    switchMap((acesso) => ('falha' in acesso ? of(acesso.falha) : attach(req, next, acesso.token))),
  );
};

function falhaDaRenovacao(
  req: HttpRequest<unknown>,
  erro: unknown,
  envios: EnviosSemDesfecho,
): Observable<AcessoDoPedido> {
  if (!(erro instanceof RenovacaoSemResposta)) return throwError(() => erro);
  return of({ falha: respostaSemEnvio(req, envios) });
}

function respostaSemEnvio(
  req: HttpRequest<unknown>,
  envios: EnviosSemDesfecho,
): HttpResponse<unknown> {
  const problema = falhaDoPedido(req, envios);
  const headers = new HttpHeaders();
  return new HttpResponse({
    body: apiFailure(problema, problema.status, headers),
    status: problema.status,
    statusText: '',
    headers,
    url: req.url,
  });
}

function falhaDoPedido(req: HttpRequest<unknown>, envios: EnviosSemDesfecho): ProblemDetails {
  if (!ehMetodoDeEnvio(req.method)) return problemaDeRede();
  const envio = identificacaoDoEnvio(req);
  return envio !== null && envios.semDesfecho(envio) ? problemaDeRede() : pedidoNaoEnviado();
}

function attach(
  req: HttpRequest<unknown>,
  next: HttpHandlerFn,
  token: string | undefined,
): Observable<HttpEvent<unknown>> {
  if (!token) {
    return next(req);
  }
  const cloned = req.clone({
    setHeaders: { Authorization: `Bearer ${token}` },
  });
  return next(cloned);
}

function isUrlAllowed(req: HttpRequest<unknown>, allowedUrls: readonly string[]): boolean {
  if (allowedUrls.length === 0) {
    return false;
  }
  const target = resolveUrl(req.url);
  return allowedUrls.some((allowed) => matchesAllowedUrl(target, allowed));
}

function resolveUrl(url: string): string {
  try {
    return new URL(url, globalThis.location?.origin ?? 'http://localhost').toString();
  } catch {
    return url;
  }
}

function matchesAllowedUrl(target: string, allowed: string): boolean {
  const normalizedAllowed = allowed.endsWith('/') ? allowed : `${allowed}/`;
  const normalizedTarget = target.endsWith('/') ? target : `${target}/`;
  return normalizedTarget.startsWith(normalizedAllowed);
}
