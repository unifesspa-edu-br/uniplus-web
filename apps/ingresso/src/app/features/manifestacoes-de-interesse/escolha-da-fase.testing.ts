import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { esperarUmTurno } from '@uniplus/shared-testing';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';

const BASE = 'http://localhost:5000';
export const PROCESSO_ID = '01960000-0000-7000-0000-0000000005aa';
export const FASE_ID = '01960000-0000-7000-0000-0000000005f1';
export const ROTA_DOS_TIPOS_DE_FASE = `${BASE}/api/configuracao/tipos-de-fase`;
export const ROTA_DOS_PROCESSOS = `${BASE}/api/selecao/processos-seletivos`;
export const ROTA_DO_PROCESSO = `${ROTA_DOS_PROCESSOS}/${PROCESSO_ID}`;

export const faseDoCronograma = (chave: string, organizadaEmChamadas: boolean, id = FASE_ID) => ({
  id,
  chave,
  codigo: chave,
  tipoFase: { organizadaEmChamadas },
  cronograma: { inicio: '2027-01-29T15:00:00Z', fim: '2027-02-02T21:00:00Z' },
});

export const processo = (fases = [faseDoCronograma('MATRICULA', true)]) => ({
  id: PROCESSO_ID,
  nome: 'Processo Seletivo Fictício 2027',
  cronogramaFases: fases,
});

export interface Tela<T> {
  readonly fixture: ComponentFixture<T>;
  readonly api: HttpTestingController;
  readonly host: HTMLElement;
  texto(): string;
  propagar(): Promise<void>;
  /** Responde ao único pedido do endereço e propaga a resposta. */
  responder(url: string, corpo: unknown, status?: number, link?: string): Promise<void>;
  clicar(rotulo: string): Promise<void>;
}

async function propagarEm<T>(fixture: ComponentFixture<T>): Promise<void> {
  await esperarUmTurno();
  fixture.detectChanges();
  TestBed.tick();
  fixture.detectChanges();
}

function respostaEm<T>(fixture: ComponentFixture<T>, api: HttpTestingController) {
  return async (url: string, corpo: unknown, status = 200, link?: string): Promise<void> => {
    const pedido = api.expectOne((requisicao) => requisicao.url === url);
    const headers: Record<string, string> = link ? { Link: link } : {};
    pedido.flush(corpo as object, { status, statusText: 'resposta', headers });
    await propagarEm(fixture);
  };
}

function cliqueEm<T>(fixture: ComponentFixture<T>) {
  return async (rotulo: string): Promise<void> => {
    const host = fixture.nativeElement as HTMLElement;
    const botao = [...host.querySelectorAll('button')].find((candidato) =>
      candidato.textContent?.includes(rotulo),
    );
    if (!botao) throw new Error(`Botão «${rotulo}» não está na tela.`);
    botao.click();
    await propagarEm(fixture);
  };
}

function telaDe<T>(fixture: ComponentFixture<T>, api: HttpTestingController): Tela<T> {
  const host = fixture.nativeElement as HTMLElement;
  return {
    fixture,
    api,
    host,
    texto: () => host.textContent?.replace(/\s+/g, ' ') ?? '',
    propagar: () => propagarEm(fixture),
    responder: respostaEm(fixture, api),
    clicar: cliqueEm(fixture),
  };
}

function configurar(): void {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      provideRouter([]),
      { provide: SELECAO_BASE_PATH, useValue: BASE },
      { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
    ],
  });
}

export async function montar<T>(
  componente: Type<T>,
  entradas: Record<string, unknown>,
): Promise<Tela<T>> {
  configurar();
  const fixture = TestBed.createComponent(componente);
  for (const [nome, valor] of Object.entries(entradas)) fixture.componentRef.setInput(nome, valor);
  await propagarEm(fixture);
  return telaDe(fixture, TestBed.inject(HttpTestingController));
}
