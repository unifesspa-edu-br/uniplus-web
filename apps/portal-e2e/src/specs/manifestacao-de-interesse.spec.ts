import { expect, test, type Locator, type Page } from '@playwright/test';
import { horizontalOverflow, runAxeWcagAA, SENHA_DAS_PERSONAS, tabAte } from '@uniplus/shared-e2e';
import { keycloakLogin, resetPasswords } from '../support/keycloak-login';
import { simularManifestacao } from '../support/manifestacao-simulada';
import { inscricaoSimulada, simularMinhasInscricoes } from '../support/minhas-inscricoes-simuladas';

async function abrirLista(page: Page): Promise<void> {
  await simularMinhasInscricoes(page, [inscricaoSimulada(true)]);
  await page.goto('/inscricao');
  await keycloakLogin(page, 'candidato', SENHA_DAS_PERSONAS, {
    expectRedirectTo: /^https?:\/\/[^/]+\/inscricao(?:[?#]|$)/,
  });
}

async function acionarPeloTeclado(page: Page, alvo: Locator): Promise<void> {
  await tabAte(page, alvo);
  await page.keyboard.press('Enter');
}

async function conferirLarguraEAcessibilidade(page: Page): Promise<void> {
  expect(await horizontalOverflow(page)).toEqual([]);
  const analise = await runAxeWcagAA(page, { exclude: ['vlibras-widget, [vw]'] });
  expect(analise.violations).toEqual([]);
}

test.beforeAll(async () => {
  await resetPasswords([{ username: 'candidato', password: SENHA_DAS_PERSONAS }]);
});

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
});

test('manifesta interesse só com o teclado e vê o comprovante', async ({ page }) => {
  const servidor = await simularManifestacao(page, 'ABERTO');
  await abrirLista(page);
  await acionarPeloTeclado(page, page.getByRole('link', { name: /Manifestação de interesse/ }));
  await conferirLarguraEAcessibilidade(page);

  await acionarPeloTeclado(
    page,
    page.getByRole('button', { name: 'Manifestar interesse na 1ª chamada' }),
  );
  const dialogo = page.getByRole('dialog');
  await expect(dialogo).toContainText('perde o direito de concorrer às vagas remanescentes');
  await acionarPeloTeclado(page, dialogo.getByRole('button', { name: 'Confirmar manifestação' }));

  await expect(page.getByRole('main')).toContainText('foi registrada em 11/02/2027 às 10:30');
  await expect(page.getByRole('heading', { name: 'Comprovante da manifestação' })).toBeVisible();
  expect(servidor.confirmacoes).toEqual([{ numeroDaChamada: 1 }]);
});

async function abrirDialogoComTextoAmpliado(page: Page): Promise<void> {
  const manifestar = page.getByRole('button', { name: 'Manifestar interesse na 1ª chamada' });
  await tabAte(page, manifestar);
  await expect(manifestar).toBeInViewport({ ratio: 1 });
  expect(await horizontalOverflow(page)).toEqual([]);
  await page.keyboard.press('Enter');
}

async function conferirDialogoComTextoAmpliado(page: Page): Promise<void> {
  const dialogo = page.getByRole('dialog');
  const fechar = dialogo.getByRole('button', { name: 'Fechar', exact: true });
  await expect(fechar).toBeFocused();
  await expect(fechar).toBeInViewport({ ratio: 1 });
  for (const nome of ['Voltar', 'Confirmar manifestação']) {
    const botao = dialogo.getByRole('button', { name: nome, exact: true });
    await tabAte(page, botao);
    await expect(botao).toBeInViewport({ ratio: 1 });
  }
  expect(await horizontalOverflow(page)).toEqual([]);
  expect(await dialogo.evaluate((elemento) => elemento.scrollWidth <= elemento.clientWidth)).toBe(
    true,
  );
}

for (const width of [768, 1280]) {
  test(`permite confirmar pelo teclado com texto a 200% em ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 720 });
    const servidor = await simularManifestacao(page, 'ABERTO');
    await abrirLista(page);
    await acionarPeloTeclado(page, page.getByRole('link', { name: /Manifestação de interesse/ }));
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    await abrirDialogoComTextoAmpliado(page);
    await conferirDialogoComTextoAmpliado(page);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Comprovante da manifestação' })).toBeVisible();
    expect(servidor.confirmacoes).toEqual([{ numeroDaChamada: 1 }]);
  });
}

test('com o prazo encerrado explica a consequência e não oferece a ação', async ({ page }) => {
  await simularManifestacao(page, 'ENCERRADO');
  await abrirLista(page);
  await page.getByRole('link', { name: /Manifestação de interesse/ }).click();

  const principal = page.getByRole('main');
  await expect(principal).toContainText('Prazo encerrado sem manifestação');
  await expect(principal).toContainText('Você perdeu o direito de concorrer');
  await expect(page.getByRole('button', { name: /Manifestar interesse/ })).toHaveCount(0);
  await conferirLarguraEAcessibilidade(page);
});

for (const width of [768, 1280]) {
  test(`em ${width} px mostra o prazo aberto sem rolagem lateral`, async ({ page }) => {
    await page.setViewportSize({ width, height: 720 });
    await simularManifestacao(page, 'ABERTO');
    await abrirLista(page);
    await page.getByRole('link', { name: /Manifestação de interesse/ }).click();

    const acao = page.getByRole('button', { name: 'Manifestar interesse na 1ª chamada' });
    await expect(acao).toBeVisible();
    await conferirLarguraEAcessibilidade(page);
  });
}
