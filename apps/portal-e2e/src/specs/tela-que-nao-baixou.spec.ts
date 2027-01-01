import { expect, test, type Page } from '@playwright/test';
import { cortarDownloadDaTela, runAxeWcagAA } from '@uniplus/shared-e2e';
import { simularAutenticacao, simularServicos } from '../support/autenticacao';
import { simularListaDeProcessos } from '../support/link-das-publicacoes';

const aviso = (page: Page) => page.getByRole('dialog', { name: 'A tela não foi carregada' });
const busca = (page: Page) => page.getByRole('searchbox', { name: 'Buscar por edital ou título' });
const linkDaAcessibilidade = (page: Page) =>
  page.getByRole('link', { name: 'WCAG 2.1 AA · e-MAG 3.1: declaração de acessibilidade' });
const ALVO = 'ptl-declaracao-de-acessibilidade-page';
const MOLDURA = 'ptl-portal-shell';
const SEM_RESPOSTA = 'O sistema não respondeu. Verifique sua conexão e tente de novo.';

async function prepararPortal(page: Page): Promise<void> {
  await simularServicos(page);
  await simularAutenticacao(page);
  await simularListaDeProcessos(page);
}

test('com o aplicativo aberto, preserva a tela e o formulário, e só recarrega pelo botão', async ({
  page,
}) => {
  await prepararPortal(page);
  await page.goto('/processos');
  await expect(busca(page)).toBeVisible();
  await busca(page).fill('Edital ainda não salvo');
  const download = await cortarDownloadDaTela(page, ALVO);

  await linkDaAcessibilidade(page).click();

  await expect(aviso(page)).toBeVisible();
  expect(download.cortes()).toBeGreaterThan(0);
  await expect(aviso(page)).toHaveAccessibleDescription(/recarregue a página.*não salvou/);
  expect(await aviso(page).textContent()).not.toContain('acessibilidade');
  await expect(aviso(page).getByRole('button', { name: 'Fechar' })).toBeFocused();
  await expect(aviso(page).getByRole('button', { name: 'Recarregar' })).toBeVisible();
  await expect(page).toHaveURL(/\/processos$/);
  await expect(page.getByRole('heading', { name: 'Processos seletivos', level: 1 })).toBeVisible();
  await expect(busca(page)).toHaveValue('Edital ainda não salvo');
  expect((await runAxeWcagAA(page, { exclude: ['vlibras-widget, [vw]'] })).violations).toEqual([]);

  await aviso(page).getByRole('button', { name: 'Continuar nesta tela' }).click();
  await expect(aviso(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/processos$/);
  await expect(busca(page)).toHaveValue('Edital ainda não salvo');
  await download.religar();
});

test('ao abrir o endereço com a moldura cortada, só oferece recarregar e leva à tela pedida', async ({
  page,
}) => {
  await prepararPortal(page);
  const download = await cortarDownloadDaTela(page, MOLDURA);

  await page.goto('/processos');

  await expect(aviso(page)).toBeVisible();
  expect(download.cortes()).toBeGreaterThan(0);
  await expect(aviso(page)).toHaveAccessibleDescription(/recarregue a página.*não salvou/);
  expect(await aviso(page).textContent()).not.toContain('/processos');
  await expect(aviso(page).getByRole('button', { name: 'Recarregar' })).toBeFocused();
  await expect(aviso(page).getByRole('button', { name: 'Continuar nesta tela' })).toHaveCount(0);
  await expect(aviso(page).getByRole('button', { name: 'Fechar' })).toHaveCount(0);

  await download.religar();
  await aviso(page).getByRole('button', { name: 'Recarregar' }).press('Enter');

  await expect(page).toHaveURL(/\/processos$/);
  await expect(page.getByRole('heading', { name: 'Processos seletivos', level: 1 })).toBeVisible();
  await expect(busca(page)).toBeVisible();
});

test('sem resposta do servidor não recarrega; com a rede de volta, leva à tela pedida', async ({
  page,
}) => {
  let servidorResponde = true;
  await prepararPortal(page);
  await page.route(/\/assets\/runtime-config\.json(\?.*)?$/, (rota) =>
    servidorResponde ? rota.fallback() : rota.fulfill({ status: 503, body: '' }),
  );
  await page.goto('/processos');
  const download = await cortarDownloadDaTela(page, ALVO);
  await linkDaAcessibilidade(page).click();
  await expect(aviso(page)).toBeVisible();
  expect(download.cortes()).toBeGreaterThan(0);

  servidorResponde = false;
  await aviso(page).getByRole('button', { name: 'Recarregar' }).click();
  await expect(aviso(page)).toContainText(SEM_RESPOSTA);
  await expect(page).toHaveURL(/\/processos$/);
  await expect(busca(page)).toBeVisible();

  servidorResponde = true;
  await download.religar();
  await aviso(page).getByRole('button', { name: 'Recarregar' }).click();

  await expect(page).toHaveURL(/\/acessibilidade$/);
  await expect(page.getByRole('heading', { name: 'Acessibilidade', level: 1 })).toBeVisible();
});

test('arquivo antigo respondendo 404 avisa, e recarregar busca a página nova da tela pedida', async ({
  page,
}) => {
  await prepararPortal(page);
  await page.goto('/processos');
  const download = await cortarDownloadDaTela(page, ALVO, true);

  await linkDaAcessibilidade(page).click();

  await expect(aviso(page)).toBeVisible();
  expect(download.cortes()).toBeGreaterThan(0);
  await expect(page).toHaveURL(/\/processos$/);

  await download.religar();
  const documento = page.waitForResponse(
    (resposta) =>
      resposta.request().resourceType() === 'document' &&
      resposta.url().endsWith('/acessibilidade'),
  );
  await aviso(page).getByRole('button', { name: 'Recarregar' }).click();

  expect((await documento).ok()).toBe(true);
  await expect(page).toHaveURL(/\/acessibilidade$/);
  await expect(page.getByRole('heading', { name: 'Acessibilidade', level: 1 })).toBeVisible();
});
