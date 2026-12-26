import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { PUBLICACOES_BASE_PATH } from '@uniplus/shared-data/publicacoes';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { expect, vi } from 'vitest';
import { ConfirmacaoDeSaida } from '../wizard/shared/saida-com-ato-digitado.guard';
import { documentoConfirmado } from '../wizard/shared/anexo-edital/anexo-edital.testing';
import {
  CONFORMIDADE_VERDE,
  CONFORMIDADE_LEGAL_VERDE,
  TIPO_ATO_DTO,
  PROCESSO_DTO_MINIMO,
  SNAPSHOT_DTO,
} from '../wizard/passos/revisao/revisao.testing';
import { RascunhoImportadoPage } from './rascunho-importado.page';
import { saidaDoRascunhoGuard } from './saida-do-rascunho.guard';

export const identificador = 'exemplo';
export const rascunho = `http://localhost/api/selecao/rascunhos-de-processos-seletivos/${identificador}`;
export const processo = `http://localhost/api/selecao/processos-seletivos/${identificador}`;
const documento = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  identificacao: { nome: 'Seleção de exemplo' },
};
const edital = documentoConfirmado('documento', 'a'.repeat(64), '2027-01-01T12:00:00Z');

@Component({
  selector: 'sel-teste-aplicacao',
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
class AplicacaoDeTeste {}
@Component({ selector: 'sel-teste-destino', template: 'Destino' })
class DestinoDeTeste {}

const rotas = [
  {
    path: 'processo-seletivo/rascunhos/:id',
    component: RascunhoImportadoPage,
    canDeactivate: [saidaDoRascunhoGuard],
  },
  { path: 'processo-seletivo', component: DestinoDeTeste },
  { path: 'processo-seletivo/:id', component: DestinoDeTeste },
  { path: 'saida', component: DestinoDeTeste },
];

function provedores() {
  return [
    provideRouter(rotas),
    provideHttpClient(withInterceptors([apiResultInterceptor])),
    provideHttpClientTesting(),
    { provide: SELECAO_BASE_PATH, useValue: 'http://localhost' },
    { provide: CONFIGURACAO_BASE_PATH, useValue: 'http://localhost' },
    { provide: PUBLICACOES_BASE_PATH, useValue: 'http://localhost' },
    { provide: PermissoesService, useValue: { tem: () => true } },
  ];
}

export const aguardar = () => new Promise<void>((resolver) => setTimeout(resolver, 0));

export async function montarTela() {
  TestBed.configureTestingModule({ providers: provedores() });
  const fixture = TestBed.createComponent(AplicacaoDeTeste);
  const http = TestBed.inject(HttpTestingController);
  const router = TestBed.inject(Router);
  fixture.detectChanges();
  await router.navigateByUrl(`/processo-seletivo/rascunhos/${identificador}`);
  fixture.detectChanges();
  await aguardar();
  return { fixture, http, router, elemento: fixture.nativeElement as HTMLElement };
}

function responderLeitura(pedido: TestRequest) {
  const url = pedido.request.url;
  if (url === rascunho) pedido.flush(documento, { headers: new HttpHeaders({ ETag: '"7"' }) });
  else if (url.endsWith('/conformidade-legal')) pedido.flush(CONFORMIDADE_LEGAL_VERDE);
  else if (url.endsWith('/conformidade')) pedido.flush(CONFORMIDADE_VERDE);
  else if (url.endsWith('/documentos-a-publicar')) pedido.flush([edital]);
  else if (url.endsWith('/tipos-ato')) pedido.flush([TIPO_ATO_DTO]);
  else if (url.endsWith('/edital/anexos') || url.includes('/api/configuracao/')) pedido.flush([]);
  else throw new Error(`Leitura inesperada: ${url}`);
}

export async function carregarTela(tela: Awaited<ReturnType<typeof montarTela>>) {
  for (let indice = 0; indice < 8; indice++) {
    tela.fixture.detectChanges();
    await aguardar();
    tela.http.match(() => true).forEach(responderLeitura);
  }
  await aguardarODocumento(tela);
}

/**
 * A publicação só é liberada depois do `import()` dos esquemas do documento, que leva um tempo que as
 * voltas acima não cobrem com a máquina carregada: espera-se o documento aparecer, o que só acontece
 * com o rascunho aberto e os esquemas carregados.
 */
async function aguardarODocumento(tela: Awaited<ReturnType<typeof montarTela>>) {
  await vi.waitFor(
    () => {
      tela.fixture.detectChanges();
      expect(tela.elemento.querySelector('sel-visualizacao-do-documento')).not.toBeNull();
    },
    { timeout: 4000 },
  );
}

export function botao(tela: Awaited<ReturnType<typeof montarTela>>, texto: string) {
  const resultado = [...tela.elemento.querySelectorAll('button')].find(
    (item) => item.textContent?.trim() === texto,
  );
  expect(resultado, `Botão ${texto}`).toBeDefined();
  return resultado as HTMLButtonElement;
}

export function preencher(
  tela: Awaited<ReturnType<typeof montarTela>>,
  seletor: string,
  valor: string,
) {
  const campo = tela.elemento.querySelector<HTMLInputElement | HTMLSelectElement>(seletor);
  expect(campo, `Campo ${seletor}`).not.toBeNull();
  if (!campo) return;
  campo.value = valor;
  campo.dispatchEvent(
    new Event(campo.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
  );
  tela.fixture.detectChanges();
}

export async function preencherAto(tela: Awaited<ReturnType<typeof montarTela>>) {
  preencher(tela, '#rev-numero', '123');
  preencher(tela, '#rev-tipo-ato', 'PORTARIA');
  preencher(tela, '#rev-orgao', 'Reitoria');
  preencher(tela, '#rev-serie', '1');
  preencher(tela, '#rev-ano', '2027');
  preencher(tela, '#rev-data-do-ato', '2027-01-01');
  preencher(tela, '#rev-assinante', 'Reitoria');
  preencher(tela, '#rev-periodo-inicio', '2027-05-01T08:00');
  preencher(tela, '#rev-periodo-fim', '2027-05-10T18:00');
  botao(tela, 'Atualizar checklist').click();
  await carregarTela(tela);
}

export type Tela = Awaited<ReturnType<typeof montarTela>>;
export function confirmarNoDialogo(tela: Tela, titulo: string) {
  const dialogo = [...tela.elemento.querySelectorAll('dialog')].find((item) =>
    item.textContent?.includes(titulo),
  );
  const confirmar =
    dialogo?.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]') ?? null;
  expect(confirmar, `Confirmação do diálogo ${titulo}`).not.toBeNull();
  confirmar?.click();
}

export async function prepararPublicacao() {
  const tela = await montarTela();
  await carregarTela(tela);
  await preencherAto(tela);
  return tela;
}

export async function iniciarLeituraDosAnexos(tela: Tela) {
  botao(tela, 'Publicar').click();
  tela.fixture.detectChanges();
  tela.http.expectNone(`${rascunho}/publicacao`);
  expect(tela.router.url).toBe('/processo-seletivo/rascunhos/exemplo');
  botao(tela, 'Publicar processo').click();
  await aguardar();
  return tela.http.expectOne(`${processo}/edital/anexos`);
}

export async function enviar(tela: Tela) {
  const anexos = await iniciarLeituraDosAnexos(tela);
  anexos.flush([]);
  await aguardar();
  return tela.http.expectOne(`${rascunho}/publicacao`);
}

export async function atualizar(tela: Tela) {
  await aguardar();
  tela.fixture.detectChanges();
}

function responderFalha(
  pedido: TestRequest,
  titulo: string,
  status = 503,
  code = 'uniplus.selecao.erro',
) {
  pedido.flush(
    { type: 'about:blank', title: titulo, detail: 'Detalhe da falha', code, status, traceId: '' },
    { status, statusText: 'Falha', headers: { 'Content-Type': 'application/problem+json' } },
  );
}

export async function recusar(
  tela: Tela,
  pedido: TestRequest,
  status = 503,
  code = 'uniplus.selecao.erro',
) {
  responderFalha(pedido, 'Falha na publicação', status, code);
  await atualizar(tela);
}

type CausaDaRecusa = { field: string; code: string; message: string };

function documentoRecusado(errors: readonly CausaDaRecusa[]) {
  const code = 'uniplus.selecao.documento_da_configuracao.recusado';
  return {
    type: 'about:blank',
    title: 'Documento recusado',
    code,
    status: 422,
    traceId: '',
    errors,
  };
}

export async function recusarComCausas(
  tela: Tela,
  pedido: TestRequest,
  errors: readonly CausaDaRecusa[],
) {
  pedido.flush(documentoRecusado(errors), {
    status: 422,
    statusText: 'Falha',
    headers: { 'Content-Type': 'application/problem+json' },
  });
  await atualizar(tela);
}

export function responderDetalhe(tela: Tela, sucesso: boolean) {
  const resposta = tela.http.expectOne(processo);
  if (sucesso) resposta.flush({ ...PROCESSO_DTO_MINIMO, id: identificador });
  else responderFalha(resposta, 'Falha do detalhe');
}

function responderVersao(tela: Tela, sucesso: boolean) {
  const resposta = tela.http.expectOne(`${processo}/snapshot-vigente`);
  if (sucesso) resposta.flush(SNAPSHOT_DTO);
  else responderFalha(resposta, 'Falha da versão');
}

export async function aceitar(tela: Tela, pedido: TestRequest, detalhe = true, snapshot = true) {
  pedido.flush({ id: identificador }, { status: 201, statusText: 'Criado' });
  await aguardar();
  responderDetalhe(tela, detalhe);
  responderVersao(tela, snapshot);
  await atualizar(tela);
}

export async function conferirRascunhoAusente(tela: Tela) {
  botao(tela, 'Conferir publicação').click();
  tela.http.expectOne(rascunho).flush({}, { status: 404, statusText: 'Ausente' });
  await atualizar(tela);
}

export function recarregarRascunho(tela: Tela) {
  botao(tela, 'Recarregar o processo importado').click();
  tela.http.expectOne(rascunho).flush(documento, { headers: { ETag: '"8"' } });
}

export function mesmaIntencao(primeiro: TestRequest, segundo: TestRequest) {
  expect(segundo.request.body).toEqual(primeiro.request.body);
  expect(segundo.request.headers.get('If-Match')).toBe(primeiro.request.headers.get('If-Match'));
  expect(segundo.request.headers.get('Idempotency-Key')).toBe(
    primeiro.request.headers.get('Idempotency-Key'),
  );
}

export async function repetir(tela: Tela) {
  botao(tela, 'Repetir a publicação').click();
  await atualizar(tela);
  return tela.http.expectOne(`${rascunho}/publicacao`);
}

export function simularConfirmacao(aceitar: boolean) {
  return vi.spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar').mockReturnValue(aceitar);
}

export function conferirAviso(pergunta: ReturnType<typeof simularConfirmacao>) {
  expect(pergunta).toHaveBeenCalledWith(
    expect.stringContaining('publicação deste processo importado ainda não foi confirmada'),
  );
}
