import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  type ProdutosPrevistosDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import { CLASSIFICACAO_DO_PROCESSO_ROUTES } from './classificacao.routes';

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

async function assentar(harness: RouterTestingHarness): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve));
  harness.detectChanges();
  TestBed.tick();
  harness.detectChanges();
}

/** As telas da classificação nas rotas delas, com a API simulada e as permissões dadas. */
export async function abrirClassificacao(endereco: string, permissoes: readonly string[] = []) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      provideRouter([
        {
          path: 'processo-seletivo/:id/classificacao',
          children: CLASSIFICACAO_DO_PROCESSO_ROUTES,
        },
      ]),
      { provide: SELECAO_BASE_PATH, useValue: BASE },
      { provide: PermissoesService, useValue: { tem: (p: string) => permissoes.includes(p) } },
    ],
  });
  const harness = await RouterTestingHarness.create(endereco);
  await assentar(harness);
  return telaDaClassificacao(harness);
}

function telaDaClassificacao(harness: RouterTestingHarness) {
  const api = TestBed.inject(HttpTestingController);
  const raiz = () => harness.routeNativeElement as HTMLElement;
  const pedidos = (url: string) => api.match((requisicao) => requisicao.url === url);
  const responder = async (url: string, corpo: object, status = 200) => {
    const [pedido, ...outros] = pedidos(url);
    if (!pedido || outros.length > 0) throw new Error(`Esperado um pedido para ${url}.`);
    const headers: Record<string, string> =
      status >= 400 ? { 'Content-Type': 'application/problem+json' } : {};
    pedido.flush(corpo, { status, statusText: 'resposta', headers });
    await assentar(harness);
  };
  const texto = () => (raiz().textContent ?? '').replace(/\s+/g, ' ');
  const botao = (nome: string) =>
    [...raiz().querySelectorAll('button')].find(
      (candidato) =>
        (candidato.getAttribute('aria-label') ?? candidato.textContent ?? '').trim() === nome,
    );
  const clicar = async (nome: string) => {
    botao(nome)?.click();
    await assentar(harness);
  };
  const ir = async (endereco: string) => {
    await harness.navigateByUrl(endereco);
    await assentar(harness);
  };
  return { api, raiz, pedidos, responder, texto, botao, clicar, ir };
}
