import { HttpRequest } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { expect } from 'vitest';
import { DecisaoDasInscricoesPage } from './decisao-das-inscricoes.page';
import { DeferirDialogComponent } from './deferir-dialog.component';
import { IndeferirDialogComponent } from './indeferir-dialog.component';
import { ParecerEmConjuntoDialogComponent } from '../../parecer-da-banca/parecer-em-conjunto-dialog.component';

export function descrito(elemento: Element): Element | null {
  return document.getElementById(elemento.getAttribute('aria-describedby') ?? '');
}

export function criarDialogoDeDeferimentoEmConjunto() {
  const fixture = TestBed.createComponent(ParecerEmConjuntoDialogComponent);
  fixture.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
  fixture.componentRef.setInput('escopo', { tipo: 'pagina', ids: ['i'] });
  fixture.componentRef.setInput('quantidade', 1);
  fixture.componentRef.setInput('descricaoDoEscopo', 'selecionadas');
  fixture.componentInstance.aberto.set(true);
  fixture.detectChanges();
  return fixture;
}

export function criarDialogoDeIndeferimento(
  inscricao = { id: 'i', numero: '123-ficticio', nome: 'Pessoa Exemplo' },
) {
  const fixture = TestBed.createComponent(IndeferirDialogComponent);
  fixture.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
  fixture.componentRef.setInput('inscricao', inscricao);
  fixture.componentInstance.aberto.set(true);
  fixture.detectChanges();
  return fixture;
}

export function criarDialogoDeDeferimento(
  inscricao = { id: 'i', numero: '123-ficticio', nome: 'Pessoa Exemplo' },
) {
  const fixture = TestBed.createComponent(DeferirDialogComponent);
  fixture.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
  fixture.componentRef.setInput('inscricao', inscricao);
  fixture.componentInstance.aberto.set(true);
  fixture.detectChanges();
  return fixture;
}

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

export function conferirPedido(repetido: HttpRequest<unknown>, pedido: HttpRequest<unknown>): void {
  expect(repetido.url).toBe(pedido.url);
  expect(repetido.body).toEqual(pedido.body);
  expect(repetido.headers.get('Idempotency-Key')).toBe(pedido.headers.get('Idempotency-Key'));
  expect(pedido.headers.get('Idempotency-Key')).toBeTruthy();
}

type Fixture = ReturnType<typeof TestBed.createComponent<DecisaoDasInscricoesPage>>;
type Preparacao = { fixture: Fixture; pedido: HttpRequest<unknown> };

export function clicarAtualizarLista(fixture: Fixture): void {
  const botoes: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('button'));
  const botao = botoes.find((item) => item.textContent?.includes('Atualizar lista'));
  expect(botao).toBeTruthy();
  botao?.click();
}

export function clicarTentarDeNovo(fixture: Fixture): void {
  const botoes: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('button'));
  const botao = botoes.find((item) => item.textContent?.includes('Tentar de novo'));
  expect(botao).toBeTruthy();
  botao?.click();
}

export async function preparar(http: HttpTestingController, url: string): Promise<Preparacao> {
  const fixture = await prepararEmVoo(http, url);
  return { fixture, pedido: await tornarIncerto(fixture, http) };
}

export async function prepararEmVoo(http: HttpTestingController, url: string): Promise<Fixture> {
  const fixture = await abrir();
  lista(http, url).flush([
    { inscricaoId: 'a', sugestao: { codigo: 'DEFERIR', rotulo: 'Deferir' } },
  ]);
  await atualizar(fixture);
  fixture.nativeElement.querySelector('tbody tr button[aria-label^="Indeferir"]').click();
  await atualizar(fixture);
  responderMotivosDesfavoraveis(http);
  await atualizar(fixture);
  preencher(fixture);
  await atualizar(fixture);
  return fixture;
}

function responderMotivosDesfavoraveis(http: HttpTestingController): void {
  http
    .expectOne((req) => req.url.endsWith('/motivos-de-decisao'))
    .flush([{ id: 'motivo', descricao: 'Desfavorável', sentido: { codigo: 'DESFAVORAVEL' } }]);
}

function preencher(fixture: Fixture): void {
  const dialogo = fixture.nativeElement.querySelector('sel-indeferir-dialog');
  dialogo.querySelector('select').value = 'motivo';
  dialogo.querySelector('select').dispatchEvent(new Event('change'));
  dialogo.querySelector('textarea').value = 'Justificativa';
  dialogo.querySelector('textarea').dispatchEvent(new Event('input'));
  dialogo.querySelector('button.btn--primary').click();
}

async function tornarIncerto(
  fixture: Fixture,
  http: HttpTestingController,
): Promise<HttpRequest<unknown>> {
  const requisicao = http.expectOne(
    (req) => req.method === 'POST' && req.url.endsWith('/decisoes-da-homologacao'),
  );
  requisicao.flush({}, { status: 500, statusText: 'Erro' });
  await atualizar(fixture);
  return requisicao.request;
}

export async function repetir(
  fixture: Fixture,
  pedido: HttpRequest<unknown>,
  http: HttpTestingController,
): Promise<void> {
  const dialogo = fixture.nativeElement.querySelector('sel-indeferir-dialog');
  conferirDialogo(dialogo);
  dialogo.querySelector('button.btn--primary').click();
  await atualizar(fixture);
  const repetido = http.expectOne((req) => req.method === 'POST' && req.url === pedido.url);
  conferirPedido(repetido.request, pedido);
  repetido.flush({}, { status: 500, statusText: 'Erro' });
  await atualizar(fixture);
}

function conferirDialogo(dialogo: HTMLElement): void {
  expect(dialogo.textContent).toContain('Este é o envio anterior');
  expect(dialogo.textContent).toContain('Repetir envio');
  expect(dialogo.querySelector('select')?.value).toBe('motivo');
  expect(dialogo.querySelector('textarea')?.value).toBe('Justificativa');
}
