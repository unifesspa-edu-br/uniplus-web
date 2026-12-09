import { expect, test, type Page, type Route, type TestInfo } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { join } from 'node:path';
import { TIPOS } from '../support/dados-de-tipos-e-dados';
import { json, prepararPagina, semRolagemHorizontal } from '../support/listas-de-tipos-e-dados';
import { filtrarTipos } from '../support/tipos-documento-api';

const LARGURAS = [320, 768, 1366, 1920, 3840];
const PRIMEIRA_PAGINA = [
  ...TIPOS,
  {
    ...TIPOS[0],
    id: '01960000-0000-7000-0000-0000000000d3',
    codigo: 'HISTORICO',
    nome: 'Histórico escolar',
  },
];
const SEGUNDA_PAGINA = [
  { ...TIPOS[0], id: '01960000-0000-7000-0000-0000000000d4', codigo: 'DIPLOMA', nome: 'Diploma' },
  {
    ...TIPOS[0],
    id: '01960000-0000-7000-0000-0000000000d5',
    codigo: 'CERTIFICADO',
    nome: 'Certificado',
  },
];
const PROXIMA_PAGINA =
  '</api/configuracao/tipos-documento?cursor=SEGUNDA&direction=next>; rel="next"';

async function responderLista(route: Route): Promise<void> {
  if (route.request().method() === 'OPTIONS') return json(route, null);
  const url = new URL(route.request().url());
  const busca = url.searchParams.has('q');
  const segunda = url.searchParams.get('cursor') === 'SEGUNDA';
  const pagina = segunda ? SEGUNDA_PAGINA : PRIMEIRA_PAGINA;
  const encontrados = filtrarTipos([...PRIMEIRA_PAGINA, ...SEGUNDA_PAGINA], url);
  await route.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: {
      'access-control-allow-origin': '*',
      'access-control-expose-headers': 'Link',
      ...(segunda || busca ? {} : { Link: PROXIMA_PAGINA }),
    },
    body: JSON.stringify(busca ? encontrados : pagina),
  });
}

async function conferirNomeDoCabecalho(page: Page): Promise<void> {
  await expect(page.locator('.panel thead th').first()).toHaveAccessibleName('Número na página');
}

async function conferirNumeros(page: Page, numeros: string[]): Promise<void> {
  await expect(page.locator('.panel tbody td[data-label="Número na página"]')).toHaveText(numeros);
}

async function conferirCartoes(page: Page): Promise<void> {
  const linhas = page.locator('.panel tbody tr');
  await expect(linhas.first()).toHaveCSS('display', 'block');
  const rotulos = await linhas
    .locator('td[data-label="Número na página"]')
    .evaluateAll((celulas) =>
      celulas.map((celula) => getComputedStyle(celula, '::before').content),
    );
  expect(rotulos).toEqual(Array(3).fill('"Número na página"'));
}

async function conferirAcessibilidade(page: Page): Promise<void> {
  await semRolagemHorizontal(page, page.locator('html'));
  const resultado = await runAxeWcagAA(page);
  expect(resultado.violations, JSON.stringify(resultado.violations, null, 2)).toEqual([]);
}

async function capturar(
  page: Page,
  testInfo: TestInfo,
  largura: number,
  etapa: string,
): Promise<void> {
  const nome = `tipos-documento-${testInfo.project.name}-${largura}-${etapa}.png`;
  await page.screenshot({
    path: join(process.env['CAPTURAS_DIR'] ?? testInfo.outputDir, nome),
    fullPage: true,
  });
}

async function conferirPrimeiraPagina(
  page: Page,
  testInfo: TestInfo,
  largura: number,
): Promise<void> {
  await page.setViewportSize({ width: largura, height: 900 });
  await page.goto('/tipos-documento');
  await conferirNumeros(page, ['1', '2', '3']);
  if (largura < 768) await conferirCartoes(page);
  else await conferirNomeDoCabecalho(page);
  await conferirAcessibilidade(page);
  await capturar(page, testInfo, largura, 'pagina1');
}

async function conferirPaginaSeguinte(
  page: Page,
  testInfo: TestInfo,
  largura: number,
): Promise<void> {
  await page
    .getByRole('navigation', { name: 'Paginação de tipos de documento' })
    .getByRole('button', { name: 'Próximo' })
    .click();
  await conferirNumeros(page, ['1', '2']);
  await expect(page.locator('.panel tbody')).toContainText('Diploma');
  await capturar(page, testInfo, largura, 'pagina2');
}

async function conferirBusca(page: Page, testInfo: TestInfo, largura: number): Promise<void> {
  await page.getByRole('searchbox', { name: 'Buscar tipo de documento' }).fill('Certificado');
  await conferirNumeros(page, ['1']);
  await expect(page.locator('.panel tbody')).toContainText('Certificado');
  await capturar(page, testInfo, largura, 'busca');
}

test('numeração dos tipos de documento por página e busca', async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  await prepararPagina(page, testInfo, 'PENDENTE');
  await page.route(/\/api\/configuracao\/tipos-documento(\?.*)?$/, responderLista);
  for (const largura of LARGURAS) {
    await test.step(`${largura} px`, async () => {
      await conferirPrimeiraPagina(page, testInfo, largura);
      await conferirPaginaSeguinte(page, testInfo, largura);
      await conferirBusca(page, testInfo, largura);
    });
  }
  await expect(page.getByRole('searchbox', { name: 'Buscar tipo de documento' })).toHaveValue(
    'Certificado',
  );
});
