import { expect, test, type Page, type Request, type TestInfo } from '@playwright/test';
import {
  ID_DO_PROCESSO_COMPLETO,
  PROCESSO_PUBLICADO_COMPLETO,
} from '../fixtures/processo-publicado-completo';
import { mockarApiDaConsulta } from '../support/api-da-consulta-varredura';
import { irAoPasso } from '../support/navega-passo';
import { responder } from '../support/responder';
import { instalarPreferencia, temaDoProject } from '../support/tema';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  'access-control-allow-headers': 'authorization, accept',
};
const ID = ID_DO_PROCESSO_COMPLETO;
const NOME = PROCESSO_PUBLICADO_COMPLETO.nome;
const ROTA_DO_PROCESSO = new RegExp(`/api/selecao/processos-seletivos/${ID}(\\?.*)?$`);
const ROTA_DA_LISTA = /\/api\/selecao\/processos-seletivos(\?.*)?$/;
const UNIDADES = '/api/organizacao/unidades';
const DADOS = '/api/configuracao/dados-candidato';
const FORMATOS = '/api/selecao/vocabularios/formatos-permitidos';
const CATALOGOS_DA_OFERTA_FORA = [
  UNIDADES,
  DADOS,
  '/api/configuracao/ofertas-curso',
  '/api/configuracao/cursos',
  '/api/configuracao/modalidades',
  '/api/configuracao/referencias-reserva-demografica',
  '/api/selecao/regras-catalogo',
];

type Status = 'rascunho' | 'publicado';

interface Cenario {
  readonly nome: string;
  readonly status: Status;
  readonly caminho: string;
  readonly ofertaForaDoPadrao?: boolean;
}

interface CatalogosObservados {
  readonly vistos: string[];
  readonly pendentes: Set<Request>;
}

function ehGetDaApi(pedido: Request): boolean {
  return pedido.method() === 'GET' && new URL(pedido.url()).pathname.includes('/api/');
}

function ehPedidoDeCatalogo(pedido: Request): boolean {
  const url = new URL(pedido.url());
  return ehGetDaApi(pedido) && !/\/(processos-seletivos|atos)(\/|$)/.test(url.pathname);
}

function chaveDoCatalogo(pedido: Request): string {
  const url = new URL(pedido.url());
  url.searchParams.sort();
  return `${url.pathname}?${url.searchParams}`;
}

function contarCatalogos(page: Page): CatalogosObservados {
  const vistos: string[] = [];
  const pendentes = new Set<Request>();
  page.on('request', (pedido) => {
    if (!ehGetDaApi(pedido)) return;
    pendentes.add(pedido);
    if (ehPedidoDeCatalogo(pedido)) vistos.push(chaveDoCatalogo(pedido));
  });
  const terminar = (pedido: Request) => pendentes.delete(pedido);
  page.on('requestfinished', terminar);
  page.on('requestfailed', terminar);
  return { vistos, pendentes };
}

const repetidos = (v: readonly string[]) => v.filter((chave, i) => v.indexOf(chave) !== i);

function ofertaDivergente() {
  const oferta = PROCESSO_PUBLICADO_COMPLETO.distribuicaoVagas[0];
  return {
    ...oferta,
    id: '01a0d640-0000-7000-8000-0000000000f9',
    ofertaCursoOrigemId: '01a0d640-0000-7000-8000-0000000000fa',
    regraDistribuicao: { ...oferta.regraDistribuicao, versao: 'v2' },
  };
}

const PROCESSO_COM_OFERTA_FORA = {
  ...PROCESSO_PUBLICADO_COMPLETO,
  situacao: { codigo: 'RASCUNHO', rotulo: 'Rascunho' },
  distribuicaoVagas: [...PROCESSO_PUBLICADO_COMPLETO.distribuicaoVagas, ofertaDivergente()],
};

const RESUMO_NA_LISTA = {
  id: ID,
  nome: NOME,
  tipoProcesso: PROCESSO_PUBLICADO_COMPLETO.tipoProcesso,
  situacao: { codigo: 'RASCUNHO', rotulo: 'Rascunho' },
  criadoEm: PROCESSO_PUBLICADO_COMPLETO.criadoEm,
};

const CENARIOS: readonly Cenario[] = [
  { nome: 'processo novo', status: 'rascunho', caminho: '/processo-seletivo/novo' },
  { nome: 'rascunho', status: 'rascunho', caminho: `/processo-seletivo/${ID}` },
  {
    nome: 'rascunho com oferta fora do padrão',
    status: 'rascunho',
    caminho: `/processo-seletivo/${ID}`,
    ofertaForaDoPadrao: true,
  },
  { nome: 'publicado', status: 'publicado', caminho: `/processo-seletivo/${ID}` },
];

function pediu(vistos: readonly string[], caminho: string): boolean {
  return vistos.some((chave) => chave.startsWith(`${caminho}?`));
}

function contarPedidos(vistos: readonly string[], caminho: string): number {
  return vistos.filter((chave) => chave.startsWith(`${caminho}?`)).length;
}

function catalogosEsperados(cenario: Cenario): readonly string[] {
  return cenario.ofertaForaDoPadrao ? CATALOGOS_DA_OFERTA_FORA : [UNIDADES, DADOS];
}

async function esperarCatalogos(
  observados: CatalogosObservados,
  esperados: readonly string[],
): Promise<void> {
  await expect
    .poll(() => ({
      pendentes: observados.pendentes.size,
      ausentes: esperados.filter((caminho) => !pediu(observados.vistos, caminho)),
    }))
    .toEqual({ pendentes: 0, ausentes: [] });
}

async function abrirVagasERevisao(page: Page, testInfo: TestInfo, cenario: Cenario): Promise<void> {
  if (!cenario.ofertaForaDoPadrao) return;
  await irAoPasso(page, 'Vagas', testInfo);
  await irAoPasso(page, 'Revisão e publicação', testInfo);
  await expect(
    page.getByRole('heading', { name: 'Ofertas com configuração própria' }),
  ).toBeVisible();
}

async function abrirCenario(
  page: Page,
  testInfo: TestInfo,
  cenario: Cenario,
): Promise<CatalogosObservados> {
  await mockarApiDaConsulta(page, cenario.status);
  if (cenario.ofertaForaDoPadrao) {
    await responder(page, ROTA_DO_PROCESSO, PROCESSO_COM_OFERTA_FORA, CORS);
  }
  await instalarPreferencia(page, temaDoProject(testInfo.project.name));
  const observados = contarCatalogos(page);
  await page.goto(cenario.caminho);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await abrirVagasERevisao(page, testInfo, cenario);
  await esperarCatalogos(observados, catalogosEsperados(cenario));
  return observados;
}

async function prepararLista(page: Page, testInfo: TestInfo): Promise<void> {
  await mockarApiDaConsulta(page, 'rascunho');
  await responder(page, ROTA_DA_LISTA, [RESUMO_NA_LISTA], CORS);
  await instalarPreferencia(page, temaDoProject(testInfo.project.name));
}

async function abrirPelaLista(page: Page): Promise<void> {
  const link = page.getByRole('link', { name: NOME, exact: true });
  await expect(link).toBeVisible();
  await link.click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

async function voltarPeloMenuDaTela(page: Page): Promise<void> {
  const abrirMenu = page.getByRole('button', { name: 'Abrir menu', exact: true });
  if (await abrirMenu.isVisible()) {
    await abrirMenu.click();
    const dialogo = page.getByRole('dialog', { name: 'Menu de navegação' });
    await expect(dialogo).toBeVisible();
    await dialogo.getByRole('link', { name: 'Processos seletivos', exact: true }).click();
    return;
  }
  await page
    .getByRole('navigation', { name: 'Navegação principal' })
    .getByRole('link', { name: 'Processos seletivos', exact: true })
    .click();
}

async function voltarEReabrir(page: Page, observados: CatalogosObservados): Promise<string[]> {
  await voltarPeloMenuDaTela(page);
  await expect(page.getByRole('link', { name: NOME, exact: true })).toBeVisible();
  observados.vistos.length = 0;
  await abrirPelaLista(page);
  await esperarCatalogos(observados, [UNIDADES, FORMATOS]);
  return [...observados.vistos];
}

test.describe('Catálogos da página do processo seletivo, uma vez — matriz DS @ds', () => {
  for (const cenario of CENARIOS) {
    test(`${cenario.nome}: cada catálogo uma vez, com unidades e dados`, async ({
      page,
    }, testInfo) => {
      const observados = await abrirCenario(page, testInfo, cenario);
      const vistos = observados.vistos;
      expect(repetidos(vistos), cenario.nome).toEqual([]);
      expect(pediu(vistos, UNIDADES), 'unidades').toBe(true);
      expect(pediu(vistos, DADOS), 'dados do candidato').toBe(true);
    });
  }

  test('voltar à lista e reabrir pede unidades e formatos exatamente uma vez', async ({
    page,
  }, testInfo) => {
    await prepararLista(page, testInfo);
    const observados = contarCatalogos(page);
    await page.goto('/processo-seletivo');
    await expect(page.getByRole('link', { name: NOME, exact: true })).toBeVisible();
    observados.vistos.length = 0;
    await abrirPelaLista(page);
    await esperarCatalogos(observados, [UNIDADES, FORMATOS]);
    const leituras = [[...observados.vistos], await voltarEReabrir(page, observados)];
    for (const leitura of leituras) {
      expect(repetidos(leitura)).toEqual([]);
      expect(contarPedidos(leitura, UNIDADES)).toBe(1);
      expect(contarPedidos(leitura, FORMATOS)).toBe(1);
    }
  });
});
