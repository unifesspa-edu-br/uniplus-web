import { expect, test, type Page } from '@playwright/test';
import { cortarDownloadDaTela, mockPermissoesEfetivas } from '@uniplus/shared-e2e';

const aviso = (page: Page) => page.getByRole('dialog', { name: 'A tela não foi carregada' });
const ALVO = 'ing-matriculas';

test('avisa quando Matrículas não baixa e recarregar abre a tela pedida', async ({ page }) => {
  await mockPermissoesEfetivas(page, ['ingresso:chamadas:consultar']);
  const download = await cortarDownloadDaTela(page, ALVO);

  await page.goto('/matriculas');

  await expect(aviso(page)).toBeVisible();
  expect(download.cortes()).toBeGreaterThan(0);
  await expect(aviso(page)).toHaveAccessibleDescription(/recarregue a página.*não salvou/);
  await expect(aviso(page).getByRole('button', { name: 'Recarregar' })).toBeFocused();
  await expect(aviso(page).getByRole('button', { name: 'Continuar nesta tela' })).toHaveCount(0);

  await download.religar();
  await aviso(page).getByRole('button', { name: 'Recarregar' }).press('Enter');

  await expect(page).toHaveURL(/\/matriculas$/);
  await expect(page.getByRole('heading', { name: 'Matrículas', level: 1 })).toBeVisible();
});
