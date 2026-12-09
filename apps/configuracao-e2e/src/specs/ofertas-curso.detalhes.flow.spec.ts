import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import { strict as assert } from 'node:assert';
import { mkdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import {
  CODIGO_DA_OFERTA,
  CURSO,
  IDENTIFICADOR_DA_OFERTA,
  LOCAL,
  OFERTA,
  UNIDADE,
} from '../support/dados-de-oferta-de-curso';
import { mockConfiguracaoRuntimeConfig } from '../support/runtime-config';

const SEGUNDA_OFERTA = {
  ...OFERTA,
  id: '01960000-0000-7000-0000-0000000000d2',
  codigo: 'ENGENHARIA_CIVIL_MARABA_2',
  formatoPedagogico: { codigo: 'EAD', rotulo: 'EAD' },
  regimeDeFuncionamento: { codigo: 'INTENSIVO', rotulo: 'Intensivo' },
  regimeDeTurno: { codigo: 'INTEGRAL', rotulo: 'Integral' },
  turnos: [{ codigo: 'VESPERTINO', rotulo: 'Vespertino' }],
  vagasAnuaisAutorizadas: 60,
};
const PRIMEIROS_DADOS = [
  ['Modalidade de ensino', 'Presencial'],
  ['Regime de funcionamento', 'Extensivo'],
  ['Regime de turno', 'Regular'],
  ['Turnos', 'Matutino'],
];
const SEGUNDOS_DADOS = [
  ['Modalidade de ensino', 'EAD'],
  ['Regime de funcionamento', 'Intensivo'],
  ['Regime de turno', 'Integral'],
  ['Turnos', 'Vespertino'],
];
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, accept, idempotency-key',
};

async function responder(route: Route, dados: unknown): Promise<void> {
  if (route.request().method() === 'OPTIONS') {
    await route.fulfill({ status: 204, headers: CORS });
    return;
  }
  await route.fulfill({ status: 200, headers: CORS, contentType: 'application/json', json: dados });
}

async function preparar(page: Page): Promise<void> {
  await mockConfiguracaoRuntimeConfig(page);
  await page.route(/\/api\/configuracao\/ofertas-curso(\?.*)?$/, (rota) =>
    responder(rota, [OFERTA, SEGUNDA_OFERTA]),
  );
  await page.route(/\/api\/configuracao\/cursos(\?.*)?$/, (rota) => responder(rota, [CURSO]));
  await page.route(/\/api\/configuracao\/locais-oferta(\?.*)?$/, (rota) =>
    responder(rota, [LOCAL]),
  );
  await page.route(/\/api\/organizacao\/unidades(\?.*)?$/, (rota) => responder(rota, [UNIDADE]));
}

function detalhes(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Detalhes da oferta de curso', exact: true });
}

function codigo(page: Page): Locator {
  return page.getByRole('button', {
    name: `Ver os detalhes da oferta de curso ${CODIGO_DA_OFERTA}`,
    exact: true,
  });
}

async function abrirPagina(page: Page): Promise<void> {
  await page.goto('/ofertas-curso');
  await expect(page.getByRole('heading', { name: 'Oferta de curso', level: 1 })).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveCount(2);
}

async function tabAteCodigo(page: Page): Promise<void> {
  for (let passo = 0; passo < 100; passo += 1) {
    await page.keyboard.press('Tab');
    if (await codigo(page).evaluate((elemento) => elemento === document.activeElement)) break;
  }
  await expect(codigo(page)).toBeFocused();
}

async function conferirDados(dialogo: Locator, dados: string[][]): Promise<void> {
  await expect(dialogo).toBeVisible();
  const pares = dialogo.locator('dl > div');
  await expect(pares).toHaveCount(4);
  await expect(pares.locator('dt')).toHaveText(dados.map(([rotulo]) => rotulo));
  await expect(pares.locator('dd')).toHaveText(dados.map(([, valor]) => valor));
}

async function resumoDoFoco(dialogo: Locator) {
  return dialogo.evaluate((elemento) => {
    const ativo = document.activeElement;
    return {
      tagName: ativo?.tagName,
      id: ativo?.id,
      descricao: ativo?.getAttribute('aria-label') || ativo?.textContent?.trim().slice(0, 80),
      dentro: elemento.contains(ativo),
      foraDoDocumento: ativo === document.body || ativo === document.documentElement,
    };
  });
}

async function conferirFoco(dialogo: Locator, page: Page, tecla: string): Promise<void> {
  let passosDentro = 0;
  for (let passo = 0; passo < 6; passo += 1) {
    await page.keyboard.press(tecla);
    const foco = await resumoDoFoco(dialogo);
    expect(foco.dentro || foco.foraDoDocumento, `Foco ativo: ${JSON.stringify(foco)}`).toBe(true);
    if (foco.dentro) passosDentro += 1;
  }
  expect(passosDentro, `${tecla} não levou o foco a um controle da janela`).toBeGreaterThan(0);
}

async function semRolagemHorizontal(page: Page): Promise<void> {
  const largura = await page.evaluate(() => ({
    visivel: document.documentElement.clientWidth,
    total: document.documentElement.scrollWidth,
  }));
  expect(largura.total).toBeLessThanOrEqual(largura.visivel);
}

async function esperarFimDasAnimacoes(page: Page): Promise<void> {
  await page.evaluate(() => Promise.all(document.getAnimations().map((item) => item.finished)));
}

async function capturar(page: Page, caminho: string, fullPage: boolean): Promise<void> {
  await esperarFimDasAnimacoes(page);
  await page.screenshot({ path: caminho, fullPage });
  expect((await stat(caminho)).size).toBeGreaterThan(0);
}

async function capturarCombinacao(page: Page, diretorio: string, largura: number, tema: string) {
  await page.setViewportSize({ width: largura, height: largura === 3840 ? 2160 : 900 });
  await page.evaluate((valor) => sessionStorage.setItem('tema-captura', valor), tema);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', tema);
  await expect(page.locator('tbody tr')).toHaveCount(2);
  await semRolagemHorizontal(page);
  await capturar(page, join(diretorio, `oferta-curso-lista-${largura}-${tema}.png`), true);
  await tabAteCodigo(page);
  await page.keyboard.press('Enter');
  await expect(detalhes(page)).toBeVisible();
  await semRolagemHorizontal(page);
  await capturar(page, join(diretorio, `oferta-curso-detalhes-${largura}-${tema}.png`), false);
}

async function prepararCapturas(page: Page, diretorio: string): Promise<void> {
  await mkdir(diretorio, { recursive: true });
  await page.addInitScript(() => {
    const theme = sessionStorage.getItem('tema-captura') ?? 'light';
    localStorage.setItem(
      'uniplus.a11y',
      JSON.stringify({ theme, contrast: false, fontMode: 'default' }),
    );
  });
  await abrirPagina(page);
}

async function capturarTudo(page: Page, diretorio: string | undefined): Promise<number> {
  if (!diretorio) return 0;
  await prepararCapturas(page, diretorio);
  for (const tema of ['light', 'dark']) {
    for (const largura of [320, 768, 1366, 1920, 3840]) {
      await capturarCombinacao(page, diretorio, largura, tema);
    }
  }
  return 20;
}

test.beforeEach(async ({ page }) => {
  await preparar(page);
});

test('Enter e Espaço abrem os quatro pares da primeira oferta pelo teclado', async ({ page }) => {
  await abrirPagina(page);
  await tabAteCodigo(page);
  await page.keyboard.press('Enter');
  await conferirDados(detalhes(page), PRIMEIROS_DADOS);
  await detalhes(page)
    .locator('.uni-dialog__footer')
    .getByRole('button', { name: 'Fechar' })
    .click();
  await expect(codigo(page)).toBeFocused();
  await page.keyboard.press('Space');
  await conferirDados(detalhes(page), PRIMEIROS_DADOS);
  await expect(detalhes(page)).toBeVisible();
});

test('Tab e Shift+Tab mantêm o foco dentro da janela de detalhes', async ({ page }) => {
  await abrirPagina(page);
  await codigo(page).click();
  await expect(detalhes(page)).toBeVisible();
  await conferirFoco(detalhes(page), page, 'Tab');
  await conferirFoco(detalhes(page), page, 'Shift+Tab');
});

test('Escape fecha os detalhes e devolve o foco ao código', async ({ page }) => {
  await abrirPagina(page);
  await codigo(page).click();
  await expect(detalhes(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(detalhes(page)).toBeHidden();
  await expect(codigo(page)).toBeFocused();
});

for (const [local, seletor] of [
  ['rodapé', '.uni-dialog__footer'],
  ['cabeçalho', '.uni-dialog__header'],
]) {
  test(`Fechar no ${local} encerra os detalhes e devolve o foco ao código`, async ({ page }) => {
    await abrirPagina(page);
    await codigo(page).click();
    await detalhes(page).locator(seletor).getByRole('button', { name: 'Fechar' }).click();
    await expect(detalhes(page)).toBeHidden();
    await expect(codigo(page)).toBeFocused();
  });
}

test('clicar em outra célula da segunda linha abre os detalhes da segunda oferta', async ({
  page,
}) => {
  await abrirPagina(page);
  const linha = page.locator('tbody tr').filter({ hasText: SEGUNDA_OFERTA.codigo });
  const celula = linha.getByRole('cell', { name: '60', exact: true });
  await celula.scrollIntoViewIfNeeded();
  const caixa = await celula.boundingBox();
  assert(caixa, 'A célula de vagas e-MEC da segunda oferta não está visível.');
  await page.mouse.click(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
  await conferirDados(detalhes(page), SEGUNDOS_DADOS);
  await expect(detalhes(page)).toBeVisible();
});

test('Editar abre o formulário sem abrir os detalhes', async ({ page }) => {
  await abrirPagina(page);
  await page
    .getByRole('button', { name: `Editar oferta de curso ${IDENTIFICADOR_DA_OFERTA}`, exact: true })
    .click();
  const formulario = page.getByRole('dialog', { name: 'Formulário de oferta de curso' });
  await expect(formulario).toBeVisible();
  await expect(
    formulario.getByRole('heading', { name: 'Editar oferta de curso', level: 2 }),
  ).toBeVisible();
  await expect(detalhes(page)).toBeHidden();
});

test('Remover abre a confirmação sem abrir os detalhes', async ({ page }) => {
  await abrirPagina(page);
  await page
    .getByRole('button', {
      name: `Remover oferta de curso ${IDENTIFICADOR_DA_OFERTA}`,
      exact: true,
    })
    .click();
  await expect(page.getByRole('dialog', { name: 'Remover oferta de curso' })).toBeVisible();
  await expect(detalhes(page)).toBeHidden();
});

test('fechar os detalhes mantém a URL e as duas ofertas na lista', async ({ page }) => {
  await abrirPagina(page);
  const url = page.url();
  await codigo(page).click();
  await detalhes(page)
    .locator('.uni-dialog__footer')
    .getByRole('button', { name: 'Fechar' })
    .click();
  await expect(detalhes(page)).toBeHidden();
  await expect(page).toHaveURL(url);
  await expect(page.locator('tbody tr')).toHaveCount(2);
  await expect(page.locator('tbody tr').locator('td:first-child code')).toHaveText([
    CODIGO_DA_OFERTA,
    SEGUNDA_OFERTA.codigo,
  ]);
});

test('captura lista e detalhes nos dois temas e cinco larguras sem rolagem horizontal', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const diretorio = process.env['E2E_CAPTURAS_DIR'];
  expect(await capturarTudo(page, diretorio)).toBe(diretorio ? 20 : 0);
});
