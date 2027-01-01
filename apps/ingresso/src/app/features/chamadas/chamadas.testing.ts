import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Provider, Type, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { authErrorInterceptor } from '@uniplus/shared-auth/interceptors';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { INGRESSO_BASE_PATH } from '@uniplus/shared-data/ingresso';
import { esperarUmTurno } from '@uniplus/shared-testing';
import { SELECAO_BASE_PATH, type SnapshotVigenteDto } from '@uniplus/shared-data/selecao';
import { vi, type MockInstance } from 'vitest';

export const BASE = 'http://localhost:5000';
export const PROCESSO_ID = '01960000-0000-7000-0000-0000000005aa';
export const FASE_ID = '01960000-0000-7000-0000-0000000005f1';
export const CHAMADA_ID = '01960000-0000-7000-0000-0000000005c1';

export const ROTA_DOS_PROCESSOS = `${BASE}/api/selecao/processos-seletivos`;
export const ROTA_DA_VERSAO_PUBLICADA = `${ROTA_DOS_PROCESSOS}/${PROCESSO_ID}/snapshot-vigente`;
export const ROTA_DAS_CHAMADAS = `${BASE}/api/ingresso/processos-seletivos/${PROCESSO_ID}/fases/${FASE_ID}/chamadas`;
export const ROTA_DA_CHAMADA = `${ROTA_DAS_CHAMADAS}/${CHAMADA_ID}`;
export const ROTA_DAS_CONVOCACOES = `${ROTA_DA_CHAMADA}/convocacoes`;

export const faseDoCronograma = (chave: string, organizadaEmChamadas: boolean, id = FASE_ID) => ({
  id,
  chave,
  codigo: chave,
  tipoFaseNome: chave,
  organizadaEmChamadas,
  inicio: '2027-01-29T15:00:00Z',
  fim: '2027-02-02T21:00:00Z',
});

/** A resposta da versão publicada, só com o que as telas de chamadas leem dela. */
export const versaoPublicada = (
  fases = [faseDoCronograma('MATRICULA', true)],
): SnapshotVigenteDto => ({
  snapshotPublicacaoId: '01960000-0000-7000-0000-00000000b001',
  atoId: '01960000-0000-7000-0000-00000000b002',
  schemaVersion: '1.0',
  algoritmoHash: 'SHA-256',
  hashConfiguracao: 'a'.repeat(64),
  hashEdital: 'b'.repeat(64),
  configuracao: {
    nome: 'PSR 2027',
    cronogramaFases: { fases },
    etapas: [{ id: 'e1', nome: 'Entrevista' }],
  },
});

export const CHAMADA = {
  id: CHAMADA_ID,
  numero: 1,
  dataPublicacao: '2027-01-28T15:00:00Z',
  inicioDoEnvio: '2027-01-29T11:00:00Z',
  fimDoEnvio: '2027-02-02T21:00:00Z',
  totalDeConvocados: 40,
};

const concedidas = signal<readonly string[]>([]);

export function conceder(...codigos: string[]): void {
  concedidas.set(codigos);
}

const permissoes = {
  temAlguma: (...codigos: string[]) => codigos.some((codigo) => concedidas().includes(codigo)),
};

const PROVEDORES: Provider[] = [
  { provide: SELECAO_BASE_PATH, useValue: BASE },
  { provide: INGRESSO_BASE_PATH, useValue: BASE },
  { provide: PermissoesService, useValue: permissoes },
  { provide: AuthService, useValue: {} },
];

export interface Tela<T> {
  readonly fixture: ComponentFixture<T>;
  readonly api: HttpTestingController;
  readonly host: HTMLElement;
  /** A navegação que o interceptor faria para o acesso negado. */
  readonly navegar: MockInstance;
  texto(): string;
  propagar(): Promise<void>;
  /** Responde ao único pedido do endereço e propaga a resposta. */
  responder(url: string, corpo: unknown, status?: number, link?: string): Promise<void>;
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
    if (status >= 400) headers['Content-Type'] = 'application/problem+json';
    pedido.flush(corpo as object, { status, statusText: 'resposta', headers });
    await propagarEm(fixture);
  };
}

function configurar(): void {
  TestBed.configureTestingModule({
    providers: [
      // Na ordem da aplicação: a reação à recusa fica por fora de quem embrulha a resposta.
      provideHttpClient(withInterceptors([authErrorInterceptor, apiResultInterceptor])),
      provideHttpClientTesting(),
      provideRouter([]),
      ...PROVEDORES,
    ],
  });
}

function criar<T>(componente: Type<T>, entradas: Record<string, unknown>): ComponentFixture<T> {
  const fixture = TestBed.createComponent(componente);
  for (const [nome, valor] of Object.entries(entradas)) fixture.componentRef.setInput(nome, valor);
  return fixture;
}

function telaDe<T>(fixture: ComponentFixture<T>, api: HttpTestingController): Tela<T> {
  const host = fixture.nativeElement as HTMLElement;
  return {
    fixture,
    api,
    host,
    navegar: vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true),
    texto: () => host.textContent?.replace(/\s+/g, ' ') ?? '',
    propagar: () => propagarEm(fixture),
    responder: respostaEm(fixture, api),
  };
}

export async function montar<T>(
  componente: Type<T>,
  entradas: Record<string, unknown> = {},
): Promise<Tela<T>> {
  configurar();
  const fixture = criar(componente, entradas);
  const api = TestBed.inject(HttpTestingController);
  await propagarEm(fixture);
  return telaDe(fixture, api);
}
