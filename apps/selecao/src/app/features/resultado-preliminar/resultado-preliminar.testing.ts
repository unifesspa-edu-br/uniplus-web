import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  ParticipacaoNoResultadoPreliminarCodigo,
  SituacaoDaAnaliseDaPessoaCodigo,
  SituacaoDoResultadoPreliminarCodigo,
  TipoDeBancaCodigo,
  SELECAO_BASE_PATH,
  type ConferenciaDoResultadoPreliminar,
  type PessoaDoResultadoPreliminar,
  type ResultadoPreliminarDaChamada,
} from '@uniplus/shared-data/selecao';

import { criarUsuarioStub } from '../inscricoes/inscricoes-do-processo.testing';
// Carregada antes dos testes: a primeira carga pela rota não cabe no prazo de um teste.
import './chamada/conferencia-da-chamada.page';
import { RESULTADO_PRELIMINAR_ROUTES } from './resultado-preliminar.routes';

export const BASE = 'http://api';
export const PROCESSO = 'p1';
export const DO_PROCESSO = `${BASE}/api/selecao/processos-seletivos/${PROCESSO}`;
export const RESULTADOS = `${DO_PROCESSO}/resultados-preliminares`;
export const PREVISTOS = `${DO_PROCESSO}/produtos-previstos`;
export const CAMPOS = `${BASE}/api/selecao/campos-divulgacao`;
export const CAMPOS_DIVULGAVEIS = [
  { codigo: 'NOME', nome: 'Nome completo' },
  { codigo: 'NUMERO_INSCRICAO', nome: 'Número da inscrição' },
];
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

export const ENDERECO_DA_CHAMADA = `${ENDERECO_DA_LISTA}/fases/fase-1/chamadas/chamada-1/produtos/produto-1`;
export const CONFERENCIA = `${DO_PROCESSO}/fases/fase-1/chamadas/chamada-1/produtos/produto-1/resultado-preliminar`;

const CONFERENCIA_DA_PRIMEIRA_CHAMADA: ConferenciaDoResultadoPreliminar = {
  chamadaId: 'chamada-1',
  chamadaNumero: 1,
  faseNome: 'Habilitação',
  ciclo: 1,
  fimDoEnvio: '2027-02-05T02:59:00Z',
  inicioDaFase: null,
  produto: { produtoId: 'produto-1', nome: 'Resultado preliminar da habilitação' },
  bancas: [
    { bancaId: 'b1', nome: 'Análise documental 1', total: 40, concluidas: 40, faltam: 0 },
    { bancaId: 'b2', nome: 'Heteroidentificação 1', total: 12, concluidas: 10, faltam: 2 },
  ],
  totalDePessoas: 45,
  contaPodeVerPessoas: true,
  politicaDeDivulgacao: { numeroDaVersao: 1, camposPublicos: [], justificativa: null },
  semEnvio: 3,
  aguardamEncaminhamento: { esperandoBanca: 2, naoDeterminado: 1 },
  prazoPrevisto: { inicio: '2027-02-12T12:00:00Z', fim: '2027-02-16T12:00:00Z' },
  impedimentos: [],
};

export function conferencia(
  extra: Partial<ConferenciaDoResultadoPreliminar> = {},
): ConferenciaDoResultadoPreliminar {
  return { ...CONFERENCIA_DA_PRIMEIRA_CHAMADA, ...extra };
}

export const PESSOAS = `${CONFERENCIA}/pessoas`;

const PESSOA_COM_DOCUMENTOS_INDEFERIDOS: PessoaDoResultadoPreliminar = {
  numeroInscricao: '2027-000001',
  participacao: { codigo: ParticipacaoNoResultadoPreliminarCodigo.AVALIADA, rotulo: 'Avaliada' },
  analises: [
    {
      assunto: { codigo: TipoDeBancaCodigo.BANCA_ANALISE_DOCUMENTAL, rotulo: 'Análise documental' },
      situacao: { codigo: SituacaoDaAnaliseDaPessoaCodigo.INDEFERIDA, rotulo: 'Indeferida' },
      motivos: [
        { codigo: 'M1', descricao: 'Documento ilegível', itensDoEdital: ['9.33.1', '9.34'] },
        { codigo: 'M2', descricao: 'Documento fora do prazo de validade', itensDoEdital: [] },
      ],
    },
  ],
};

/** Pessoa fictícia convocada, com a análise documental indeferida. */
export function pessoaDoResultado(
  extra: Partial<PessoaDoResultadoPreliminar> = {},
): PessoaDoResultadoPreliminar {
  return { ...PESSOA_COM_DOCUMENTOS_INDEFERIDOS, ...extra };
}

type UsuarioDeTeste = ReturnType<typeof criarUsuarioStub>;

async function assentar(harness: RouterTestingHarness): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve));
  harness.detectChanges();
  TestBed.tick();
  harness.detectChanges();
}

const ROTAS = [
  { path: 'processo-seletivo/:id/resultados-preliminares', children: RESULTADO_PRELIMINAR_ROUTES },
];

function configurar(): void {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      provideRouter(ROTAS, withComponentInputBinding()),
      { provide: SELECAO_BASE_PATH, useValue: BASE },
      { provide: UserContextService, useValue: criarUsuarioStub() },
    ],
  });
}

export interface Resposta {
  readonly status?: number;
  readonly cabecalhos?: Record<string, string>;
}

const pedidosPara = (url: string) =>
  TestBed.inject(HttpTestingController).match((requisicao) => requisicao.url === url);

async function responderPedido(
  harness: RouterTestingHarness,
  url: string,
  corpo: object,
  { status = 200, cabecalhos = {} }: Resposta,
): Promise<void> {
  const [pedido, ...outros] = pedidosPara(url);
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

function conteudoDaTela(raiz: () => HTMLElement) {
  const texto = () => (raiz().textContent ?? '').replace(/\s+/g, ' ');
  const botao = (nome: string) => botaoDe(raiz(), nome);
  return { raiz, texto, botao };
}

function acoesNaTela(
  harness: RouterTestingHarness,
  botao: (nome: string) => HTMLElement | undefined,
) {
  /** Processa o que a API simulada ou o relógio do teste acabaram de entregar. */
  const atualizar = () => assentar(harness);
  const responder = (url: string, corpo: object, resposta: Resposta = {}) =>
    responderPedido(harness, url, corpo, resposta);
  const clicar = async (nome: string) => {
    botao(nome)?.click();
    await atualizar();
  };
  const outra = () => entrarComOutraConta(harness);
  return { pedidos: pedidosPara, responder, clicar, atualizar, entrarComOutraConta: outra };
}

function telaDoResultado(harness: RouterTestingHarness) {
  const api = TestBed.inject(HttpTestingController);
  const conteudo = conteudoDaTela(() => harness.routeNativeElement as HTMLElement);
  return { api, ...conteudo, ...acoesNaTela(harness, conteudo.botao) };
}

/** As telas do resultado preliminar nas rotas delas, com a API simulada. */
export async function abrirResultadoPreliminar(endereco: string) {
  configurar();
  const harness = await RouterTestingHarness.create(endereco);
  await assentar(harness);
  return telaDoResultado(harness);
}

export type TelaDoResultado = ReturnType<typeof telaDoResultado>;
