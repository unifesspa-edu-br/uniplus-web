import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PermissoesService, UserContextService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  type ProdutosPrevistosDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import { criarUsuarioStub } from '../inscricoes/inscricoes-do-processo.testing';
import { CLASSIFICACAO_DO_PROCESSO_ROUTES } from './classificacao.routes';

export const NOME_DO_PROCESSO = 'Processo seletivo 2027';
export const BASE = 'http://api';
export const PROCESSO = 'p1';
export const ITEM_PRELIMINAR = 'r1';
export const PREVISTOS = `${BASE}/api/selecao/processos-seletivos/${PROCESSO}/produtos-previstos`;
export const calculosDe = (produtoId: string) =>
  `${PREVISTOS}/${produtoId}/calculos-da-classificacao`;

function itemPrevisto(id: string, nome: string, papel: string, decideClassificacao = true) {
  return {
    id,
    tipoCodigo: id,
    tipoNome: nome,
    papel: { rotulo: papel },
    ciclo: 1,
    decideClassificacao,
  };
}

/** Só os campos que as telas da classificação leem. */
export function previstos(): ProdutosPrevistosDoProcessoDto {
  return {
    nomeDoProcesso: NOME_DO_PROCESSO,
    fases: [
      {
        produtos: [
          itemPrevisto(ITEM_PRELIMINAR, 'Resultado preliminar', 'Preliminar'),
          itemPrevisto('h1', 'Resultado da homologação', 'Preliminar', false),
        ],
        etapas: [{ produtos: [itemPrevisto('r2', 'Resultado final', 'Definitivo')] }],
      },
    ],
    etapasSemFase: [],
  } as unknown as ProdutosPrevistosDoProcessoDto;
}

/** Responde à leitura dos itens previstos que a tela faz só para nomear o processo na trilha. */
export function responderNomeDoProcesso(api: HttpTestingController): void {
  api
    .expectOne((pedido) => pedido.url.endsWith('/produtos-previstos'))
    .flush({ nomeDoProcesso: NOME_DO_PROCESSO });
}

async function assentar(harness: RouterTestingHarness): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve));
  harness.detectChanges();
  TestBed.tick();
  harness.detectChanges();
}

function configurar(permissoes: readonly string[]): void {
  const rotas = [
    { path: 'processo-seletivo/:id/classificacao', children: CLASSIFICACAO_DO_PROCESSO_ROUTES },
  ];
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      provideRouter(rotas),
      { provide: SELECAO_BASE_PATH, useValue: BASE },
      { provide: PermissoesService, useValue: { tem: (p: string) => permissoes.includes(p) } },
      { provide: UserContextService, useValue: criarUsuarioStub() },
    ],
  });
}

/** As telas da classificação nas rotas delas, com a API simulada e as permissões dadas. */
export async function abrirClassificacao(endereco: string, permissoes: readonly string[] = []) {
  configurar(permissoes);
  const harness = await RouterTestingHarness.create(endereco);
  await assentar(harness);
  return telaDaClassificacao(harness);
}

/** Entrega a resposta ao único pedido pendente do endereço. */
async function responderPedido(
  harness: RouterTestingHarness,
  url: string,
  corpo: object,
  { status, cabecalhos }: { status: number; cabecalhos: Record<string, string> },
): Promise<void> {
  const api = TestBed.inject(HttpTestingController);
  const [pedido, ...outros] = api.match((requisicao) => requisicao.url === url);
  if (!pedido || outros.length > 0) throw new Error(`Esperado um pedido para ${url}.`);
  const headers: Record<string, string> =
    status >= 400 ? { 'Content-Type': 'application/problem+json' } : cabecalhos;
  pedido.flush(corpo, { status, statusText: 'resposta', headers });
  await assentar(harness);
}

function botaoDe(raiz: HTMLElement, nome: string): HTMLButtonElement | undefined {
  return [...raiz.querySelectorAll('button')].find(
    (botao) => (botao.getAttribute('aria-label') ?? botao.textContent ?? '').trim() === nome,
  );
}

function acoesDaTela(harness: RouterTestingHarness, raiz: () => HTMLElement) {
  const botao = (nome: string) => botaoDe(raiz(), nome);
  const clicar = async (nome: string) => {
    botao(nome)?.click();
    await assentar(harness);
  };
  const ir = async (endereco: string) => {
    await harness.navigateByUrl(endereco);
    await assentar(harness);
  };
  return { botao, clicar, ir };
}

function telaDaClassificacao(harness: RouterTestingHarness) {
  const api = TestBed.inject(HttpTestingController);
  const raiz = () => harness.routeNativeElement as HTMLElement;
  const pedidos = (url: string) => api.match((requisicao) => requisicao.url === url);
  const responder = (url: string, corpo: object, status = 200, cabecalhos = {}) =>
    responderPedido(harness, url, corpo, { status, cabecalhos });
  const texto = () => (raiz().textContent ?? '').replace(/\s+/g, ' ');
  return { api, raiz, pedidos, responder, texto, ...acoesDaTela(harness, raiz) };
}
