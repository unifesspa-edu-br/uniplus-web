import { expect, type Page, type Route, type TestInfo } from '@playwright/test';
import { OFERTAS_DA_MEDICINA } from '../fixtures/medicina/catalogos-da-medicina';
import { DISTRIBUICAO_DA_MEDICINA } from '../fixtures/medicina/distribuicao-da-medicina';
import { PROCESSO_DA_MEDICINA } from '../fixtures/vagas-da-medicina';
import { abrirVagas } from './api-das-vagas';
import { irAoPasso } from './navega-passo';

const ID_DA_OUTRA_OFERTA = '01a0d635-226e-76d9-b01f-30e5d2da7adb';
const CABECALHOS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, PUT, OPTIONS',
  'access-control-allow-headers': '*',
};
const OFERTAS = [...OFERTAS_DA_MEDICINA, { ...OFERTAS_DA_MEDICINA[0], id: ID_DA_OUTRA_OFERTA }];
const DISTRIBUICAO = [
  ...DISTRIBUICAO_DA_MEDICINA,
  {
    ...DISTRIBUICAO_DA_MEDICINA[0],
    id: '01a0d636-7bc6-791e-b5a2-357e5b60ff09',
    ofertaCursoOrigemId: ID_DA_OUTRA_OFERTA,
  },
];

type Opcoes = { numero: number; indicaCursoDaListaDeEspera: boolean };
export interface ServidorDasOpcoes {
  opcoes: Opcoes | null;
  publicado: boolean;
  envios: Opcoes[];
}

export async function abrirComServidor(page: Page, info: TestInfo): Promise<ServidorDasOpcoes> {
  await abrirVagas(page, info, { status: 'rascunho' });
  const servidor: ServidorDasOpcoes = { opcoes: null, publicado: false, envios: [] };
  await page.route(/\/api\/configuracao\/ofertas-curso(\?.*)?$/, (route) => json(route, OFERTAS));
  await page.route(
    new RegExp(`/api/selecao/processos-seletivos/${PROCESSO_DA_MEDICINA.id}`),
    (route) => responderProcesso(route, servidor),
  );
  await reabrirVagas(page, info);
  return servidor;
}

async function responderProcesso(route: Route, servidor: ServidorDasOpcoes): Promise<void> {
  const pedido = route.request();
  if (pedido.method() === 'OPTIONS') return vazio(route);
  const caminho = new URL(pedido.url()).pathname;
  if (pedido.method() === 'GET' && caminho.endsWith(PROCESSO_DA_MEDICINA.id)) {
    return json(route, processo(servidor));
  }
  if (pedido.method() === 'PUT') return gravar(route, servidor, caminho);
  await route.fallback();
}

function processo(servidor: ServidorDasOpcoes) {
  return {
    ...PROCESSO_DA_MEDICINA,
    distribuicaoVagas: DISTRIBUICAO,
    opcoesDeCurso: servidor.opcoes,
    situacao: servidor.publicado
      ? { codigo: 'PUBLICADO', rotulo: 'Publicado' }
      : { codigo: 'RASCUNHO', rotulo: 'Rascunho' },
  };
}

async function gravar(route: Route, servidor: ServidorDasOpcoes, caminho: string): Promise<void> {
  if (caminho.endsWith('/opcoes-de-curso')) {
    const opcoes = route.request().postDataJSON() as Opcoes;
    servidor.envios.push(opcoes);
    servidor.opcoes = opcoes;
  }
  await vazio(route);
}

async function vazio(route: Route): Promise<void> {
  await route.fulfill({ status: 204, headers: CABECALHOS });
}

async function json(route: Route, corpo: unknown): Promise<void> {
  if (route.request().method() === 'OPTIONS') return vazio(route);
  await route.fulfill({
    status: 200,
    headers: CABECALHOS,
    contentType: 'application/json',
    body: JSON.stringify(corpo),
  });
}

export async function reabrirVagas(page: Page, info: TestInfo): Promise<void> {
  await page.reload();
  await irAoPasso(page, 'Vagas', info);
  await expect(page.locator('sel-opcoes-de-curso')).toBeVisible();
}

export async function gravarVagas(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Gravar e avançar' }).click();
  await page.getByRole('button', { name: 'Gravar quadro de vagas' }).click();
}
