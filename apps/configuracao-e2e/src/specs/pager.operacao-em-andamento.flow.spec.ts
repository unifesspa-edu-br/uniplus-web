import { expect, test, type Locator, type Page } from '@playwright/test';
import { conferirFraseVisivelNaTela } from '@uniplus/shared-e2e';
import {
  BASE_DA_LEI,
  BASE_DA_LISTA,
  TIPOS_INSTRUMENTO,
} from '../support/api-da-base-legal-do-fada';
import { gravarPreferencias } from '../support/listas-de-tipos-e-dados';
import { mockConfiguracaoRuntimeConfig } from '../support/runtime-config';

const FRASE = 'Aguarde a ação em andamento terminar.';
const CABECALHOS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, accept, idempotency-key',
  'access-control-expose-headers': 'link',
  'content-type': 'application/json',
};

async function simularLista(page: Page, espera: Promise<void>): Promise<void> {
  await page.route(
    /\/api\/configuracao\/vocabularios\/tipos-instrumento-normativo(\?.*)?$/,
    async (route) => {
      await route.fulfill({ status: 200, headers: CABECALHOS, json: TIPOS_INSTRUMENTO });
    },
  );
  await page.route(/\/api\/configuracao\/bases-legais-fada(\?.*)?$/, async (route, request) => {
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CABECALHOS });
    if (request.method() !== 'GET') return route.continue();
    const proxima = new URL(request.url()).searchParams.get('cursor') === 'PROXIMA';
    if (proxima) await espera;
    const link = proxima
      ? '</api/configuracao/bases-legais-fada?cursor=ANTERIOR&direction=prev>; rel="prev"'
      : '</api/configuracao/bases-legais-fada?cursor=PROXIMA&direction=next>; rel="next"';
    await route.fulfill({
      status: 200,
      headers: { ...CABECALHOS, link },
      json: proxima ? [BASE_DA_LEI] : [BASE_DA_LISTA],
    });
  });
}

async function conferirSeletor(navegacao: Locator, frase: Locator): Promise<void> {
  const seletor = navegacao.locator('select');
  if ((await seletor.count()) === 0) return;
  const caixa = await seletor.boundingBox();
  const texto = await frase.boundingBox();
  if (!caixa || !texto) throw new Error('Elemento sem geometria.');
  expect(texto.y).toBeGreaterThanOrEqual(caixa.y + caixa.height);
}

async function conferirGeometria(navegacao: Locator, frase: Locator): Promise<void> {
  const caixa = await navegacao.boundingBox();
  const texto = await frase.boundingBox();
  const anterior = await navegacao.getByRole('button', { name: 'Anterior' }).boundingBox();
  const proximo = await navegacao.getByRole('button', { name: 'Próximo' }).boundingBox();
  expect(caixa && texto && anterior && proximo).toBeTruthy();
  if (!caixa || !texto || !anterior || !proximo) throw new Error('Elemento sem geometria.');
  expect(texto.width).toBeGreaterThan(8);
  expect(texto.height).toBeGreaterThan(8);
  expect(texto.x).toBeGreaterThanOrEqual(caixa.x);
  expect(texto.x + texto.width).toBeLessThanOrEqual(caixa.x + caixa.width);
  expect(texto.y).toBeGreaterThanOrEqual(caixa.y);
  expect(texto.y + texto.height).toBeLessThanOrEqual(caixa.y + caixa.height);
  expect(texto.y).toBeGreaterThanOrEqual(
    Math.max(anterior.y + anterior.height, proximo.y + proximo.height),
  );
}

async function conferirDuranteOperacao(page: Page, navegacao: Locator): Promise<void> {
  const anterior = navegacao.getByRole('button', { name: 'Anterior' });
  const proximo = navegacao.getByRole('button', { name: 'Próximo' });
  await expect(anterior).toHaveAttribute('aria-disabled', 'true');
  await expect(proximo).toHaveAttribute('aria-disabled', 'true');
  await expect(anterior).toHaveAccessibleDescription(FRASE);
  await expect(proximo).toHaveAccessibleDescription(FRASE);
  await conferirFraseVisivelNaTela(navegacao, FRASE);
  const frase = navegacao.locator('[id$="-acao-em-andamento"]');
  await expect(frase).toHaveText(FRASE);
  await expect(page.getByText(FRASE, { exact: true })).toHaveCount(1);
  await conferirGeometria(navegacao, frase);
  await conferirSeletor(navegacao, frase);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    ),
  ).toBe(true);
}

async function executarFluxo(
  page: Page,
  espera: Promise<void>,
  liberar: () => void,
): Promise<void> {
  await simularLista(page, espera);
  try {
    await page.goto('/bases-legais-fada');
    const navegacao = page.getByRole('navigation', {
      name: 'Paginação de bases legais do Fator de Atenuação',
    });
    const frase = navegacao.locator('[id$="-acao-em-andamento"]');
    await navegacao.getByRole('button', { name: 'Próximo' }).click();
    await conferirDuranteOperacao(page, navegacao);
    const noDaFrase = await frase.elementHandle();
    liberar();
    await expect(frase).toHaveText('');
    await expect(frase).toHaveClass(/sr-only/);
    expect(await frase.evaluate((elemento, anterior) => elemento === anterior, noDaFrase)).toBe(
      true,
    );
    await expect(navegacao.getByRole('button', { name: 'Anterior' })).toBeEnabled();
    const proximo = navegacao.getByRole('button', { name: 'Próximo' });
    await expect(proximo).toHaveAttribute('aria-disabled', 'true');
    await expect(proximo).toHaveAccessibleDescription('Você já está na última página.');
  } finally {
    liberar();
  }
}

function registrarTeste(
  tamanho: { width: number; height: number },
  tema: 'light' | 'contrast',
): void {
  const nomeDoTema = { light: 'claro', contrast: 'de alto contraste' }[tema];
  test(`exibe a frase em ${tamanho.width} px com o tema ${nomeDoTema}`, async ({ page }) => {
    let liberar!: () => void;
    const espera = new Promise<void>((resolve) => {
      liberar = resolve;
    });
    await page.setViewportSize(tamanho);
    await page.addInitScript(gravarPreferencias, tema);
    await mockConfiguracaoRuntimeConfig(page);
    await executarFluxo(page, espera, liberar);
  });
}

test.describe('Frase da operação em andamento no paginador', () => {
  for (const tamanho of [
    { width: 320, height: 720 },
    { width: 1366, height: 900 },
  ]) {
    for (const tema of ['light', 'contrast'] as const) registrarTeste(tamanho, tema);
  }
});
