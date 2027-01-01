import { expect, test, type Page } from '@playwright/test';
import { cortarDownloadDaTela } from '@uniplus/shared-e2e';
import { mockConfiguracaoRuntimeConfig } from '../support/runtime-config';

const aviso = (page: Page) => page.getByRole('dialog', { name: 'A tela não foi carregada' });
const ALVO = 'Cada unidade pode ter uma unidade superior do mesmo banco, sem ciclos.';

test('avisa quando Unidades não baixa e recarregar abre a tela pedida', async ({ page }) => {
  await mockConfiguracaoRuntimeConfig(page);
  const download = await cortarDownloadDaTela(page, ALVO);

  await page.goto('/unidades');

  await expect(aviso(page)).toBeVisible();
  expect(download.cortes()).toBeGreaterThan(0);
  await expect(aviso(page)).toHaveAccessibleDescription(/recarregue a página.*não salvou/);
  await expect(aviso(page).getByRole('button', { name: 'Recarregar' })).toBeFocused();
  await expect(aviso(page).getByRole('button', { name: 'Continuar nesta tela' })).toHaveCount(0);

  await download.religar();
  await aviso(page).getByRole('button', { name: 'Recarregar' }).press('Enter');

  await expect(page).toHaveURL(/\/unidades$/);
  await expect(page.getByRole('heading', { name: 'Unidades', level: 1 })).toBeVisible();
});
