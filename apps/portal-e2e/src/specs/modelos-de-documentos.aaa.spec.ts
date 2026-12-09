import { expect, test, type Page, type TestInfo } from '@playwright/test';
import {
  assertAaaVisualContract,
  assertDocumentoSemRolagemVertical,
  assertReflowContract,
  assertTextSpacingResilience,
  runAxeWcagAAAApplicable,
} from '@uniplus/shared-e2e';
import { aguardarLiberacao } from '../support/aguardar-liberacao';
import {
  modelos,
  simularModelosDeDocumentos,
  textoDeFalha,
  textoDeVazio,
  textoDoLinkDocx,
  textoDoLinkPdf,
} from '../support/modelos-de-documentos-simulados';
import {
  conferirPreferenciaAplicada,
  instalarPreferencia,
  preferenciaDoProjeto,
} from '../support/preferencia-de-acessibilidade';

async function abrir(
  page: Page,
  status: number,
  resposta: unknown,
  espera?: Promise<void>,
): Promise<void> {
  await simularModelosDeDocumentos(page, status, resposta, espera);
  await page.goto('/modelos-de-documentos');
}

async function acessibilidade(page: Page, info: TestInfo): Promise<void> {
  expect((await runAxeWcagAAAApplicable(page)).violations).toEqual([]);
  await assertAaaVisualContract(page, {
    fontMode: preferenciaDoProjeto(info.project.name).fonte,
  });
  await assertReflowContract(page);
  await assertDocumentoSemRolagemVertical(page);
  await assertTextSpacingResilience(page);
}

async function conferirCarregamento(page: Page, info: TestInfo): Promise<void> {
  const { espera, liberar } = aguardarLiberacao();
  await abrir(page, 200, modelos, espera);
  await conferirPreferenciaAplicada(page, preferenciaDoProjeto(info.project.name));
  try {
    await expect(
      page.getByRole('status').filter({ hasText: 'Carregando modelos de documentos' }),
    ).toBeAttached();
  } finally {
    liberar();
  }
}

async function conferirLinksPorTeclado(page: Page): Promise<void> {
  await page
    .getByRole('heading', { name: 'Modelos de documentos', level: 1 })
    .evaluate((titulo) => {
      titulo.setAttribute('tabindex', '-1');
      (titulo as HTMLElement).focus();
    });
  if ((page.viewportSize()?.width ?? 0) >= 600) {
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Lista', exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Cards', exact: true })).toBeFocused();
  }
  await page.keyboard.press('Tab');
  await expect(page.getByRole('searchbox', { name: 'Buscar por nome ou tipo' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: textoDoLinkDocx })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: textoDoLinkPdf })).toBeFocused();
}

test.describe('Modelos de documentos — gate AAA aplicável @aaa', () => {
  test.beforeEach(async ({ page }, info) => {
    await instalarPreferencia(page, preferenciaDoProjeto(info.project.name));
  });

  test('lista acessível e links alcançáveis pelo teclado', async ({ page }, info) => {
    await conferirCarregamento(page, info);
    await expect(page.getByRole('heading', { name: 'Declaração de renda familiar' })).toBeVisible();
    await conferirLinksPorTeclado(page);
    await acessibilidade(page, info);
    await info.attach('modelos-de-documentos', {
      body: await page.screenshot(),
      contentType: 'image/png',
    });
  });

  test('busca sem resultado é acessível', async ({ page }, info) => {
    await abrir(page, 200, modelos);
    await conferirPreferenciaAplicada(page, preferenciaDoProjeto(info.project.name));
    await page.getByRole('searchbox', { name: 'Buscar por nome ou tipo' }).fill('inexistente');
    await expect(page.getByRole('heading', { name: 'Nenhum modelo encontrado' })).toBeVisible();
    await acessibilidade(page, info);
  });

  test('estado vazio é anunciado', async ({ page }, info) => {
    await abrir(page, 200, []);
    await conferirPreferenciaAplicada(page, preferenciaDoProjeto(info.project.name));
    await expect(page.locator('ui-empty-state [role="status"]')).toContainText(textoDeVazio);
    await acessibilidade(page, info);
  });

  test('falha é anunciada', async ({ page }, info) => {
    await abrir(page, 503, { title: 'Falha' });
    await conferirPreferenciaAplicada(page, preferenciaDoProjeto(info.project.name));
    await expect(page.locator('ui-falha-de-leitura [role="alert"]')).toContainText(textoDeFalha);
    await acessibilidade(page, info);
  });
});
