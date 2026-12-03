import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Locator, type Page, type Route, type TestInfo } from '@playwright/test';
import { elementosCobertos, runAxeWcagAA } from '@uniplus/shared-e2e';
import { medirCobertura } from './tempo-da-cobertura';
import { cabecalhosCors } from './inscricoes-ficticias-paginacao';
import { temaDoProject } from '../support/tema';

type Estado = 'vazia' | 'erro';

function problemaDoEstado() {
  return {
    type: 'about:blank',
    title: 'Erro interno do servidor',
    status: 500,
    code: 'uniplus.internal.unexpected',
    traceId: '00000000000000000000000000000001',
  };
}

async function responderErro(route: Route, headers: Record<string, string>): Promise<void> {
  const json = problemaDoEstado();
  await route.fulfill({
    status: json.status,
    headers,
    contentType: 'application/problem+json',
    json,
  });
}

function eConsultaDaLista(route: Route, id: string): boolean {
  const pedido = route.request();
  return (
    new URL(pedido.url()).pathname === `/api/selecao/processos-seletivos/${id}/inscricoes` &&
    ['GET', 'OPTIONS'].includes(pedido.method())
  );
}

async function responderEstado(
  route: Route,
  id: string,
  estado: Estado,
  origem: string,
): Promise<void> {
  if (!eConsultaDaLista(route, id)) return route.fallback();
  const headers = cabecalhosCors(route, origem);
  if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
  if (estado === 'vazia') return route.fulfill({ status: 200, headers, json: [] });
  await responderErro(route, headers);
}

export async function instalarEstadoDaLista(page: Page, id: string, estado: Estado): Promise<void> {
  const origem = new URL(page.url()).origin;
  await page.route(`**/api/selecao/processos-seletivos/${id}/inscricoes**`, (route) =>
    responderEstado(route, id, estado, origem),
  );
  await page.reload();
}

async function alcancarBotao(page: Page, botao: Locator): Promise<void> {
  for (let passo = 0; passo < 100; passo++) {
    if (await botao.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('O Tab não alcançou a nova tentativa.');
}

async function tentarNovamente(page: Page): Promise<void> {
  const botao = page.getByRole('button', { name: 'Tentar novamente' });
  await expect(botao).toBeVisible();
  await alcancarBotao(page, botao);
  await expect(botao).toBeFocused();
  const resposta = page.waitForResponse(
    (res) =>
      res.request().method() === 'GET' &&
      new URL(res.url()).pathname.endsWith('/inscricoes') &&
      res.status() === 500,
  );
  await page.keyboard.press('Enter');
  await resposta;
  await expect(mensagemDoEstado(page, 'erro')).toBeVisible();
}

function mensagemDoEstado(page: Page, estado: Estado): Locator {
  if (estado === 'erro')
    return page
      .getByRole('alert')
      .getByText('Não foi possível carregar as inscrições', { exact: true });
  const titulo = 'Nenhuma inscrição enviada';
  return page
    .locator('ui-empty-state')
    .filter({ has: page.getByRole('heading', { name: titulo }) });
}

async function conferirEstado(page: Page, estado: Estado): Promise<void> {
  const mensagem = mensagemDoEstado(page, estado);
  await expect(mensagem).toBeVisible();
  await mensagem.scrollIntoViewIfNeeded();
  expect(
    await medirCobertura(`estado ${estado}`, () =>
      elementosCobertos(page, 'sel-inscricoes-do-processo'),
    ),
  ).toEqual([]);
  const resultado = await runAxeWcagAA(page);
  expect(resultado.violations.map((violacao) => violacao.id)).toEqual([]);
  if (estado === 'erro') await tentarNovamente(page);
}

export async function conferirEstadoDaLista(page: Page, estado: Estado): Promise<void> {
  await conferirEstado(page, estado);
}

function caminhoDaCaptura(info: TestInfo, nome: string): string {
  const diretorio = process.env['CAPTURAS_DIR'];
  if (diretorio === undefined) return info.outputPath(nome);
  mkdirSync(diretorio, { recursive: true });
  return join(diretorio, nome);
}

export async function capturar(page: Page, info: TestInfo, assunto: string): Promise<void> {
  const largura = await page.evaluate(() => window.innerWidth);
  const tema = temaDoProject(info.project.name);
  const nome = `lista-inscricoes-${largura}-${tema}-${assunto}-${info.project.name}.png`;
  for (const [papel, rotulo, sufixo] of [
    ['region', 'Lista de inscrições', 'lista'],
    ['navigation', 'Paginação das inscrições', 'paginacao'],
  ] as const) {
    await page.getByRole(papel, { name: rotulo }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: caminhoDaCaptura(info, `${sufixo}-${nome}`) });
  }
}
