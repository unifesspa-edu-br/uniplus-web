import { HttpRequest } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';

export function ehContagem(req: HttpRequest<unknown>, url: string): boolean {
  return (
    req.url === url &&
    req.params.get('sugestao') === 'sem-sugestao' &&
    !req.params.has('situacaoDoParecer') &&
    req.params.get('limit') === '1' &&
    req.params.get('include_total') === 'true'
  );
}

export function contagem(http: HttpTestingController, url: string) {
  return http.expectOne((req) => ehContagem(req, url));
}

export function lista(http: HttpTestingController, url: string) {
  http
    .match((req) => ehContagem(req, url))
    .forEach((req) => req.flush([], { headers: { 'X-Total-Count': '0' } }));
  return http.expectOne((req) => req.url === url && !ehContagem(req, url));
}
