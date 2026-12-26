import { expect, test } from '@playwright/test';
import { conferirFocoAoFecharOMenu } from '@uniplus/shared-e2e';
import { abrirFormularioQueSalva } from '../support/convocacao-simulada';
import { prepararAparelho } from '../support/formulario-da-convocacao-na-tela';

const DURANTE_O_PRAZO = '2027-02-03T15:00:00Z';

test('fechar o menu não deixa o foco sem lugar, mesmo com a tela alargada', async ({ page }) => {
  await prepararAparelho(page, DURANTE_O_PRAZO, 800);
  await abrirFormularioQueSalva(page);

  const endereco = page.url();

  await conferirFocoAoFecharOMenu(page);

  await expect(page).toHaveURL(endereco);
});

test('fechar a lista de seções devolve o foco à barra, mesmo sem o toque a ter focado', async ({
  page,
}) => {
  await prepararAparelho(page, DURANTE_O_PRAZO, 360);
  await abrirFormularioQueSalva(page);
  const barra = page.getByRole('button', { name: /Abrir lista de/ });

  // O clique sem foco é o do Safari e do iOS; o foco está em outro controle na abertura.
  await page.getByRole('link', { name: 'Ir para o conteúdo principal' }).focus();
  await barra.dispatchEvent('click');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');

  await expect(barra).toBeFocused();
});

test('fechar a lista de seções com a tela alargada leva o foco à seção atual', async ({ page }) => {
  await prepararAparelho(page, DURANTE_O_PRAZO, 360);
  await abrirFormularioQueSalva(page);
  await page.getByRole('button', { name: /Abrir lista de/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.keyboard.press('Escape');

  await expect(page.locator('[aria-current="step"]').filter({ visible: true })).toBeFocused();
});
