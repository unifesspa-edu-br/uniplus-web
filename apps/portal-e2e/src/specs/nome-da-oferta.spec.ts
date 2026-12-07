import { expect, test } from '@playwright/test';
import { abrirListaSimulada, DIREITO, FISICA } from '../support/lista-de-espera-simulada';

test('uma oferta apresenta o nome completo', async ({ page }) => {
  await abrirListaSimulada(page, false, true);
  await expect(page.locator('.inscricao-curso')).toHaveText(`Curso: ${FISICA}`);
});

test('a escolha apresenta os nomes completos', async ({ page }) => {
  await abrirListaSimulada(page, false);
  const seletor = page.locator('#inscricao-oferta input');
  await expect(seletor).toBeVisible();
  await seletor.focus();
  const textos = await page.locator('#inscricao-oferta [role=option]').allTextContents();
  expect(textos.map((texto) => texto.trim())).toEqual(
    [FISICA, DIREITO].sort((a, b) => a.localeCompare(b, 'pt-BR')),
  );
});
