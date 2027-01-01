import { expect, test, type Page } from '@playwright/test';
import { cortarDownloadDaTela, horizontalOverflow, runAxeWcagAA } from '@uniplus/shared-e2e';
import { simularAutenticacao, simularServicos } from '../support/autenticacao';

const aviso = (page: Page) => page.getByRole('dialog', { name: 'A tela não foi carregada' });
const ALVO = 'ptl-declaracao-de-acessibilidade-page';

test('sob /portal/, em 320 px, avisa com acessibilidade e recarrega a tela pedida sob a base', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await simularServicos(page);
  await simularAutenticacao(page);
  const download = await cortarDownloadDaTela(page, ALVO);

  await page.goto('acessibilidade');

  await expect(page.locator('base')).toHaveAttribute('href', '/portal/');
  await expect(aviso(page)).toBeVisible();
  expect(download.cortes()).toBeGreaterThan(0);
  await expect(aviso(page)).toHaveAccessibleDescription(/recarregue a página.*não salvou/);
  await expect(aviso(page).getByRole('button', { name: 'Recarregar' })).toBeFocused();
  await expect(aviso(page).getByRole('button', { name: 'Continuar nesta tela' })).toHaveCount(0);
  expect(await horizontalOverflow(page)).toEqual([]);
  expect((await runAxeWcagAA(page, { exclude: ['vlibras-widget, [vw]'] })).violations).toEqual([]);

  const arquivoAntigo = await page.request.get(new URL('versao-antiga.js', page.url()).toString());
  expect(arquivoAntigo.status()).toBe(404);
  expect(await arquivoAntigo.text()).not.toContain('ptl-root');

  await download.religar();
  const documento = page.waitForResponse(
    (resposta) =>
      resposta.request().resourceType() === 'document' &&
      resposta.url().endsWith('/portal/acessibilidade'),
  );
  await aviso(page).getByRole('button', { name: 'Recarregar' }).press('Enter');

  const resposta = await documento;
  expect(resposta.ok()).toBe(true);
  expect(resposta.headers()['etag']).toBeUndefined();
  expect(resposta.headers()['last-modified']).toBeUndefined();
  await expect(page).toHaveURL(/\/portal\/acessibilidade$/);
  await expect(page.getByRole('heading', { name: 'Acessibilidade', level: 1 })).toBeVisible();
  await expect(page.locator('base')).toHaveAttribute('href', '/portal/');
  expect(await horizontalOverflow(page)).toEqual([]);
});
