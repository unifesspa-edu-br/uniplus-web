import { expect, test, type Page } from '@playwright/test';
import { mockPermissoesEfetivas, runAxeWcagAA } from '@uniplus/shared-e2e';
import { assertSemViolacoesGraves } from '../support/a11y';
import { MODALIDADE_AC, MODALIDADE_V, V_ID } from '../support/dados-de-modalidade';
import {
  abrirEdicaoDeModalidade,
  responderRecusaDoNome,
  simularEnvioDeModalidade,
} from '../support/edicao-de-modalidade';
import { abrirFiltros } from '../support/filtros';
import { mockConfiguracaoRuntimeConfig } from '../support/runtime-config';

const CABECALHOS = { 'access-control-allow-origin': '*' };

async function preparar(page: Page): Promise<void> {
  await mockConfiguracaoRuntimeConfig(page);
  await page.route(/\/api\/configuracao\/dados-candidato(\?.*)?$/, (rota) =>
    rota.fulfill({ json: [], headers: CABECALHOS }),
  );
  await page.route(/\/api\/configuracao\/modalidades\/[^/?]+$/, (rota) =>
    rota.fulfill({ json: MODALIDADE_V, headers: CABECALHOS }),
  );
  await page.route(/\/api\/configuracao\/modalidades(\?.*)?$/, (rota) =>
    rota.fulfill({ json: [MODALIDADE_AC, MODALIDADE_V], headers: CABECALHOS }),
  );
}

test('CA-01: lista modalidades com natureza e coluna Referenciada por', async ({ page }) => {
  await preparar(page);
  await page.goto('/modalidades');
  await expect(page.locator('tbody tr')).toHaveCount(2);
  const linha = page.locator('tr[data-codigo="AC"]');
  await expect(linha.locator('td').first().locator('code')).toHaveText('AC — Ampla concorrência');
  await expect(linha.locator('.tag--info')).toContainText('Ampla concorrência');
  await expect(linha.locator('.cfg-ref-chip')).toHaveText('V — Modalidade de teste Alfa');
});

test('CA-01: chips de natureza filtram a lista', async ({ page }) => {
  await preparar(page);
  await page.goto('/modalidades');
  await abrirFiltros(page);
  await page.getByRole('button', { name: /Acao afirmativa/ }).click();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.locator('tbody')).toContainText('PcD ampla concorrência');
});

test('lista não tem violações graves de acessibilidade', async ({ page }) => {
  await preparar(page);
  await page.goto('/modalidades');
  await expect(page.locator('tbody tr')).toHaveCount(2);
  await assertSemViolacoesGraves(page);
});

test('detalhe com permissão não viola WCAG 2.1 A/AA', async ({ page }) => {
  await preparar(page);
  await page.goto(`/modalidades/${V_ID}`);
  await expect(page.getByLabel('Nome', { exact: true })).toBeVisible();
  const resultado = await runAxeWcagAA(page);
  expect(resultado.violations, JSON.stringify(resultado.violations, null, 2)).toEqual([]);
});

test('com permissão, código aparece em texto e somente três campos podem ser editados', async ({
  page,
}) => {
  await preparar(page);
  await mockPermissoesEfetivas(page, ['configuracao:modalidades:manter']);
  await page.goto(`/modalidades/${V_ID}`);
  const codigo = page
    .locator('dl > div')
    .filter({ has: page.getByText('Código', { exact: true }) });
  await expect(codigo.locator('dd')).toHaveText(MODALIDADE_V.codigo);
  const campos = page.locator('input, textarea, select');
  await expect(campos).toHaveCount(3);
  await expect(page.getByLabel('Nome', { exact: true })).toBeEditable();
  await expect(page.getByLabel('Descrição', { exact: true })).toBeEditable();
  await expect(page.getByLabel('Base legal', { exact: true })).toBeEditable();
  expect(
    await campos.evaluateAll((elementos) =>
      elementos.map(
        (elemento) =>
          (elemento as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value,
      ),
    ),
  ).not.toContain(MODALIDADE_V.codigo);
});

test('detalhe sem permissão não viola WCAG 2.1 A/AA', async ({ page }) => {
  await preparar(page);
  await mockPermissoesEfetivas(page, []);
  await page.goto(`/modalidades/${V_ID}`);
  await expect(page.getByText('Modalidade de teste Alfa')).toBeVisible();
  const resultado = await runAxeWcagAA(page);
  expect(resultado.violations, JSON.stringify(resultado.violations, null, 2)).toEqual([]);
});

test('detalhe com recusa da API no nome não viola WCAG 2.1 A/AA', async ({ page }) => {
  await simularEnvioDeModalidade(page, responderRecusaDoNome);
  await abrirEdicaoDeModalidade(page);
  await page.getByLabel('Nome', { exact: true }).fill('Nome recusado');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(
    page.locator('ui-recusa-do-campo').getByText('O nome da modalidade é obrigatório.'),
  ).toBeVisible();
  const resultado = await runAxeWcagAA(page);
  expect(resultado.violations, JSON.stringify(resultado.violations, null, 2)).toEqual([]);
});

test('detalhe sem permissão não mostra formulário', async ({ page }) => {
  await preparar(page);
  await mockPermissoesEfetivas(page, []);
  await page.goto(`/modalidades/${V_ID}`);
  await expect(page.getByText('Modalidade de teste Alfa')).toBeVisible();
  await expect(page.locator('form')).toHaveCount(0);
});
