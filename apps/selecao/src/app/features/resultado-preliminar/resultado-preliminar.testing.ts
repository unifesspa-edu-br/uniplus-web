import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  SituacaoDoResultadoPreliminarCodigo,
  SELECAO_BASE_PATH,
  type ResultadoPreliminarDaChamada,
} from '@uniplus/shared-data/selecao';

import { criarUsuarioStub } from '../inscricoes/inscricoes-do-processo.testing';
import { RESULTADO_PRELIMINAR_ROUTES } from './resultado-preliminar.routes';

export const BASE = 'http://api';
export const PROCESSO = 'p1';
export const DO_PROCESSO = `${BASE}/api/selecao/processos-seletivos/${PROCESSO}`;
export const RESULTADOS = `${DO_PROCESSO}/resultados-preliminares`;
export const PREVISTOS = `${DO_PROCESSO}/produtos-previstos`;
export const ENDERECO_DA_LISTA = `/processo-seletivo/${PROCESSO}/resultados-preliminares`;

export function resultadoDaChamada(
  extra: Partial<ResultadoPreliminarDaChamada> = {},
): ResultadoPreliminarDaChamada {
  return {
    faseId: 'fase-1',
    faseNome: 'Habilitação',
    chamadaId: 'chamada-1',
    chamadaNumero: 1,
    ciclo: 1,
    produto: { produtoId: 'produto-1', nome: 'Resultado preliminar da habilitação' },
    situacao: { codigo: SituacaoDoResultadoPreliminarCodigo.EM_AVALIACAO, rotulo: 'Em avaliação' },
    ...extra,
  };
}

type UsuarioDeTeste = ReturnType<typeof criarUsuarioStub>;

async function assentar(harness: RouterTestingHarness): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve));
  harness.detectChanges();
  TestBed.tick();
  harness.detectChanges();
}

function configurar(): void {
  const rotas = [
    {
      path: 'processo-seletivo/:id/resultados-preliminares',
      children: RESULTADO_PRELIMINAR_ROUTES,
    },
  ];
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      provideRouter(rotas, withComponentInputBinding()),
      { provide: SELECAO_BASE_PATH, useValue: BASE },
      { provide: UserContextService, useValue: criarUsuarioStub() },
    ],
  });
}

export interface Resposta {
  readonly status?: number;
  readonly cabecalhos?: Record<string, string>;
}

async function responderPedido(
  harness: RouterTestingHarness,
  url: string,
  corpo: object,
  { status = 200, cabecalhos = {} }: Resposta,
): Promise<void> {
  const api = TestBed.inject(HttpTestingController);
  const [pedido, ...outros] = api.match((requisicao) => requisicao.url === url);
  if (!pedido || outros.length > 0) throw new Error(`Esperado um pedido para ${url}.`);
  const headers: Record<string, string> =
    status >= 400 ? { 'Content-Type': 'application/problem+json' } : cabecalhos;
  pedido.flush(corpo, { status, statusText: 'resposta', headers });
  await assentar(harness);
}

async function entrarComOutraConta(harness: RouterTestingHarness): Promise<void> {
  const usuario = TestBed.inject(UserContextService) as unknown as UsuarioDeTeste;
  usuario.user.set({ id: 'pessoa-b' });
  await assentar(harness);
}

function botaoDe(raiz: HTMLElement, nome: string): HTMLButtonElement | undefined {
  return [...raiz.querySelectorAll('button')].find(
    (botao) => (botao.getAttribute('aria-label') ?? botao.textContent ?? '').trim() === nome,
  );
}

function telaDoResultado(harness: RouterTestingHarness) {
  const api = TestBed.inject(HttpTestingController);
  const raiz = () => harness.routeNativeElement as HTMLElement;
  const pedidos = (url: string) => api.match((requisicao) => requisicao.url === url);
  const responder = (url: string, corpo: object, resposta: Resposta = {}) =>
    responderPedido(harness, url, corpo, resposta);
  const texto = () => (raiz().textContent ?? '').replace(/\s+/g, ' ');
  const botao = (nome: string) => botaoDe(raiz(), nome);
  const clicar = async (nome: string) => {
    botao(nome)?.click();
    await assentar(harness);
  };
  const outraConta = () => entrarComOutraConta(harness);
  return { api, raiz, pedidos, responder, texto, botao, clicar, entrarComOutraConta: outraConta };
}

/** As telas do resultado preliminar nas rotas delas, com a API simulada. */
export async function abrirResultadoPreliminar(endereco: string) {
  configurar();
  const harness = await RouterTestingHarness.create(endereco);
  await assentar(harness);
  return telaDoResultado(harness);
}

export type TelaDoResultado = ReturnType<typeof telaDoResultado>;
