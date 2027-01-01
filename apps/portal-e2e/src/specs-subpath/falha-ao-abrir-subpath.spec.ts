import { expect, test } from '@playwright/test';
import {
  botaoRecarregar,
  contarPedidosDeDocumento,
  cortarCodigoInicial,
  esperarAplicativoAberto,
  esperarAvisoDeAbertura,
  falharRuntimeConfig,
  registrarFalhasNaAbertura,
  SELETOR_DO_AVISO,
  simularAberturaValida,
} from '@uniplus/shared-e2e';

const RAIZ = 'ptl-root';

test('sob /portal/, sem o código inicial o aviso aparece e foca o botão', async ({ page }) => {
  const corte = await cortarCodigoInicial(page);
  await page.goto('./');
  await esperarAvisoDeAbertura(page);
  expect(corte.cortes()).toBeGreaterThan(0);
  await expect(botaoRecarregar(page)).toBeFocused();
});

test('sob /portal/, configuração não lida mostra o aviso', async ({ page }) => {
  await falharRuntimeConfig(page, 'abortar');
  await page.goto('./');
  await esperarAvisoDeAbertura(page);
  await expect(page.locator(SELETOR_DO_AVISO)).toBeVisible();
});

test('sob /portal/, abertura normal esconde o aviso e abre o aplicativo', async ({ page }) => {
  await simularAberturaValida(page);
  await page.goto('./');
  await esperarAplicativoAberto(page, RAIZ);
  await expect(page.locator(SELETOR_DO_AVISO)).toHaveCount(0);
  const exibicao = await page.evaluate(() =>
    document.documentElement.style.getPropertyValue('--exibicao-do-aviso-de-abertura'),
  );
  expect(exibicao).toBe('none');
});

test('sob /portal/, o botão recarrega no mesmo endereço e abre o aplicativo', async ({ page }) => {
  await simularAberturaValida(page);
  const documentos = contarPedidosDeDocumento(page);
  const corte = await cortarCodigoInicial(page);
  await page.goto('./?abertura=teste');
  await esperarAvisoDeAbertura(page);
  await expect(botaoRecarregar(page)).toBeFocused();
  expect(documentos.total()).toBe(1);
  await corte.religar();
  await page.keyboard.press('Enter');
  await esperarAplicativoAberto(page, RAIZ);
  expect(documentos.total()).toBe(2);
  expect(documentos.enderecos()[1]).toBe(documentos.enderecos()[0]);
});

test('sob /portal/, convite pela URL recarrega sem aviso nem falha', async ({ page }) => {
  await simularAberturaValida(page);
  const falhas = await registrarFalhasNaAbertura(page);
  const documentos = contarPedidosDeDocumento(page);
  await page.goto(`./#referencia=${crypto.randomUUID()}`, { waitUntil: 'commit' });
  await esperarAplicativoAberto(page, RAIZ);
  expect(documentos.total()).toBe(2);
  expect(await falhas()).toBe(0);
  await expect(page.locator(SELETOR_DO_AVISO)).toHaveCount(0);
});
