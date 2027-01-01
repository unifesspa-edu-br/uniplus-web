import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import type { Provider } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, type ParamMap } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  type BancaDeAvaliacaoDto,
  type CadastroDaBancaDto,
  type RegrasDaChamadaDto,
  type ResumoDosCadastrosDaBancaDto,
  SituacaoDoCadastroCodigo,
  ModoDeDeliberacao,
  PapelDaBancaCodigo,
} from '@uniplus/shared-data/selecao';
import { esperarUmTurno } from '@uniplus/shared-testing';
import { BehaviorSubject } from 'rxjs';
import { vi } from 'vitest';

import { SEM_CAPACIDADES } from '../../acesso/capacidades-na-banca';
import {
  CAPACIDADES_DO_TESTE,
  capacidadesDoTeste,
} from '../../acesso/capacidades-na-banca.testing';
import { AnaliseDocumentalPage } from './analise-documental.page';

export const URL_DA_BANCA = '/api/selecao/processos-seletivos/p/fases/f/etapas/e/bancas/b';
export const BANCA: BancaDeAvaliacaoDto = {
  faseId: 'f',
  etapaId: 'e',
  bancaId: 'b',
  nome: 'Banca de análise',
  podeConduzir: false,
  papel: PapelDaBancaCodigo.AVALIA_O_MERITO,
  modoDeDeliberacao: ModoDeDeliberacao.ATO_INDIVIDUAL,
};
const PARAMETROS = { id: 'p', faseId: 'f', etapaId: 'e', bancaId: 'b' };

export type Fixture = ComponentFixture<AnaliseDocumentalPage>;

export interface Montagem {
  readonly http: HttpTestingController;
  readonly trocarDeBanca: (bancaId: string) => void;
  readonly trocarDeProcesso: (processoId: string) => void;
}

export function cadastro(parcial: Partial<CadastroDaBancaDto> = {}): CadastroDaBancaDto {
  const ordem = Number((parcial.avaliacaoId ?? 'a1').replace(/\D/g, ''));
  return {
    avaliacaoId: 'a1',
    numeroInscricao: String(2027000000 + ordem),
    nome: `Pessoa Candidata ${ordem}`,
    modalidade: { codigo: 'AC', nome: 'Ampla concorrência' },
    chamada: { id: 'c1', numero: 1 },
    situacao: SituacaoDoCadastroCodigo.DISPONIVEL,
    atribuidaAMim: false,
    ...parcial,
  };
}

const REGRAS_DA_CHAMADA: RegrasDaChamadaDto = {
  id: 'c1',
  numero: 1,
  analiseComecaEm: '2027-01-11',
  permiteAssumir: true,
  limite: 5,
};

export function resumo(
  chamada: Partial<RegrasDaChamadaDto> = {},
  minhasEmAnalise = 0,
): ResumoDosCadastrosDaBancaDto {
  return {
    minhasEmAnalise,
    podeConduzir: false,
    modalidades: [{ codigo: 'AC', nome: 'Ampla concorrência' }],
    chamadas: [{ ...REGRAS_DA_CHAMADA, ...chamada }],
  };
}

function provedores(rota: BehaviorSubject<ParamMap>) {
  return [
    provideRouter([]),
    provideHttpClient(withInterceptors([apiResultInterceptor])),
    provideHttpClientTesting(),
    { provide: ActivatedRoute, useValue: { paramMap: rota } },
    { provide: SELECAO_BASE_PATH, useValue: '' },
    CAPACIDADES_DO_TESTE,
  ];
}

export function montar(banca = BANCA, extras: readonly Provider[] = []): Montagem {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-01-12T15:00:00Z'));
  capacidadesDoTeste.set({ ...SEM_CAPACIDADES, bancasDeAvaliacao: [banca] });
  const rota = new BehaviorSubject(convertToParamMap(PARAMETROS));
  TestBed.configureTestingModule({ providers: [provedores(rota), ...extras] });
  return {
    http: TestBed.inject(HttpTestingController),
    trocarDeBanca: (bancaId) => rota.next(convertToParamMap({ ...PARAMETROS, bancaId })),
    trocarDeProcesso: (id) => rota.next(convertToParamMap({ ...PARAMETROS, id })),
  };
}

/** Espera o que o envio e a leitura das capacidades deixam para o turno seguinte. */
export async function assentar(fixture: Fixture): Promise<void> {
  await esperarUmTurno();
  TestBed.tick();
  fixture.detectChanges();
  await esperarUmTurno();
  TestBed.tick();
  fixture.detectChanges();
}

export async function abrir(): Promise<Fixture> {
  const fixture = TestBed.createComponent(AnaliseDocumentalPage);
  document.body.appendChild(fixture.nativeElement);
  await assentar(fixture);
  return fixture;
}

export function pedidoDaLista(http: HttpTestingController, urlDaBanca = URL_DA_BANCA) {
  return http.expectOne((req) => req.url === `${urlDaBanca}/avaliacoes`);
}

export function pedidoDoResumo(http: HttpTestingController, urlDaBanca = URL_DA_BANCA) {
  return http.expectOne((req) => req.url === `${urlDaBanca}/resumo-das-avaliacoes`);
}

export function pedidoDosReexames(http: HttpTestingController, urlDaBanca = URL_DA_BANCA) {
  return http.expectOne((req) => req.url === `${urlDaBanca}/reexames-de-recurso`);
}

/** Responde com lista vazia o pedido dos reexames da banca, quando ele existir. */
export function responderReexamesVazios(
  http: HttpTestingController,
  urlDaBanca = URL_DA_BANCA,
): void {
  for (const pedido of http.match((req) => req.url === `${urlDaBanca}/reexames-de-recurso`)) {
    pedido.flush([]);
  }
}

export async function responder(
  fixture: Fixture,
  http: HttpTestingController,
  cadastros: readonly CadastroDaBancaDto[],
  regras = resumo(),
): Promise<void> {
  pedidoDaLista(http).flush(cadastros);
  pedidoDoResumo(http).flush(regras);
  responderReexamesVazios(http);
  await assentar(fixture);
}

export async function abrirCom(
  http: HttpTestingController,
  cadastros: readonly CadastroDaBancaDto[],
  regras = resumo(),
): Promise<Fixture> {
  const fixture = await abrir();
  await responder(fixture, http, cadastros, regras);
  return fixture;
}

/** Abre a lista com corpos que o tipo do contrato não admite, como os de respostas incompletas. */
export async function abrirComCorpos(
  http: HttpTestingController,
  cadastros: readonly object[],
  regras: object,
): Promise<Fixture> {
  const fixture = await abrir();
  pedidoDaLista(http).flush([...cadastros]);
  pedidoDoResumo(http).flush(regras);
  responderReexamesVazios(http);
  await assentar(fixture);
  return fixture;
}

export function texto(fixture: Fixture): string {
  return (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ') ?? '';
}

export function botoes(fixture: Fixture, rotulo: string): HTMLButtonElement[] {
  const todos = (fixture.nativeElement as HTMLElement).querySelectorAll('button');
  return Array.from(todos).filter((botao) => botao.textContent?.trim() === rotulo);
}

export async function clicar(fixture: Fixture, rotulo: string, indice = 0): Promise<void> {
  botoes(fixture, rotulo)[indice].click();
  await assentar(fixture);
}

export function pedidoDeAssuncao(http: HttpTestingController) {
  return http.expectOne((req) => req.method === 'POST');
}

/** Responde com o problema que a API devolve. */
export function recusar(pedido: TestRequest, status: number, corpo: object): void {
  pedido.flush(
    { status, title: 'Recusa', code: 'uniplus.teste.recusa', ...corpo },
    { status, statusText: 'Recusa', headers: { 'Content-Type': 'application/problem+json' } },
  );
}

export function motivoDo(botao: HTMLButtonElement): string {
  const id = botao.getAttribute('aria-describedby') ?? '';
  return document.getElementById(id)?.textContent?.trim() ?? '';
}
