import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  abrirMotivos,
  DESCRICOES,
  novoServidorDosMotivos,
  pararAGravacao,
  type ServidorDosMotivos,
} from '../support/api-dos-motivos-da-fase';
import { idDoFoco } from '../support/teclado-das-decisoes';

const titulo = (page: Page) =>
  page.getByRole('heading', { name: 'Motivos de decisão', level: 3 }).first();
const caixa = (page: Page, indice: number) =>
  page.getByRole('checkbox', { name: new RegExp(DESCRICOES[indice]) }).first();

async function registrarFoco(page: Page, etapa: string): Promise<void> {
  const id = await idDoFoco(page);
  test.info().annotations.push({ type: etapa, description: id });
  expect(id).not.toBe('');
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(false);
}

async function iniciar(page: Page, servidor: ServidorDosMotivos, indice: number): Promise<Locator> {
  const controle = caixa(page, indice);
  await controle.focus();
  await controle.evaluate((elemento) => elemento.setAttribute('data-no-original', 'sim'));
  await registrarFoco(page, 'antes');
  pararAGravacao(servidor);
  await page.keyboard.press('Space');
  await expect(controle).toHaveAttribute('aria-disabled', 'true');
  expect(await controle.evaluate((elemento) => (elemento as HTMLInputElement).disabled)).toBe(
    false,
  );
  return controle;
}

async function verificarMesmoElemento(
  page: Page,
  controle: Locator,
  servidor: ServidorDosMotivos,
): Promise<void> {
  const elemento = await controle.evaluateHandle((no) => no);
  await expect(controle).toHaveAttribute('data-no-original', 'sim');
  await expect(controle).toBeFocused();
  await registrarFoco(page, 'durante');
  servidor.liberar();
  await expect(controle).not.toHaveAttribute('aria-disabled', 'true');
  expect(await elemento.evaluate((no) => no === document.activeElement)).toBe(true);
  await registrarFoco(page, 'depois');
}

async function tentarDeNovo(page: Page): Promise<void> {
  const botao = page.getByRole('button', { name: 'Tentar de novo' });
  const alerta = page.getByRole('alert').filter({ hasText: 'Tentar de novo' });
  await expect(alerta).toBeVisible();
  await botao.focus();
  await expect(botao).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(botao).toHaveCount(0);
  await expect(alerta).toHaveCount(0);
}

test.describe('Motivos da fase: foco — matriz DS @ds', () => {
  let servidor: ServidorDosMotivos;
  test.beforeEach(async ({ page }, testInfo) => {
    servidor = novoServidorDosMotivos();
    await abrirMotivos(page, testInfo, servidor);
  });

  test('ao marcar, mantém o foco na mesma caixa', async ({ page }) => {
    const controle = await iniciar(page, servidor, 1);
    await verificarMesmoElemento(page, controle, servidor);
    await expect(controle).toBeChecked();
  });

  test('ao retirar motivo ativo, mantém o foco na mesma caixa', async ({ page }) => {
    const controle = await iniciar(page, servidor, 0);
    await verificarMesmoElemento(page, controle, servidor);
    await expect(controle).not.toBeChecked();
  });

  test('ao retirar motivo desativado, leva o foco ao título', async ({ page }) => {
    const controle = await iniciar(page, servidor, 2);
    await expect(controle).toBeFocused();
    await registrarFoco(page, 'durante');
    servidor.liberar();
    await expect(controle).toHaveCount(0);
    await expect(titulo(page)).toBeFocused();
    await registrarFoco(page, 'depois');
  });

  test('ao tentar novamente, leva o foco ao título e o mantém', async ({ page }) => {
    servidor.recusar = true;
    await caixa(page, 1).focus();
    await registrarFoco(page, 'antes');
    await page.keyboard.press('Space');
    await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
    pararAGravacao(servidor);
    await tentarDeNovo(page);
    await expect(titulo(page)).toBeFocused();
    await registrarFoco(page, 'durante');
    servidor.liberar();
    await expect(caixa(page, 1)).toBeChecked();
    await expect(titulo(page)).toBeFocused();
    await registrarFoco(page, 'depois');
  });

  test('a caixa parada não envia outro pedido e restaura o estado do documento', async ({
    page,
  }) => {
    const controle = await iniciar(page, servidor, 1);
    await registrarFoco(page, 'durante');
    await page.keyboard.press('Space');
    await expect(controle).not.toBeChecked();
    await expect.poll(() => servidor.pedidos.length).toBe(1);
    servidor.liberar();
    await expect(controle).toBeChecked();
    await registrarFoco(page, 'depois');
    expect(servidor.pedidos).toHaveLength(1);
  });
});
