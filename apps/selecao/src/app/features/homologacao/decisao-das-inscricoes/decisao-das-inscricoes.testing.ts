import { HttpRequest } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DecisaoDasInscricoesPage } from './decisao-das-inscricoes.page';

export async function abrir() {
  const fixture = TestBed.createComponent(DecisaoDasInscricoesPage);
  fixture.detectChanges();
  await Promise.resolve();
  TestBed.tick();
  return fixture;
}

export async function atualizar(
  fixture: ReturnType<typeof TestBed.createComponent<DecisaoDasInscricoesPage>>,
) {
  await Promise.resolve();
  TestBed.tick();
  fixture.detectChanges();
}

export function ehContagem(req: HttpRequest<unknown>, url: string): boolean {
  return (
    req.url === url &&
    req.params.get('sugestao') === 'SEM_SUGESTAO' &&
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
