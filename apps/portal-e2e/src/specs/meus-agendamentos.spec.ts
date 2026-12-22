import { expect, test, type Locator, type Page } from '@playwright/test';
import { horizontalOverflow, runAxeWcagAA, SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { keycloakLogin, resetPasswords } from '../support/keycloak-login';

// Endereço público, que não muda: se o teste falhar por mudança dele, é a mudança que está errada.
const ENDERECO = '/meus-agendamentos';
const PAGINA = /^https?:\/\/[^/]+\/meus-agendamentos$/;

const titulo = (page: Page): Locator =>
  page.getByRole('heading', { level: 1, name: 'Meus agendamentos' });

async function abrirSemSessao(page: Page, endereco: string): Promise<void> {
  await page.goto(endereco);
  await keycloakLogin(page, 'candidato', SENHA_DAS_PERSONAS, {
    expectRedirectTo: /^https?:\/\/[^/]+\/meus-agendamentos\/?(?:[?#]|$)/,
  });
  await expect(titulo(page)).toBeVisible();
}

async function focarComTab(page: Page, alvo: Locator): Promise<void> {
  for (let tentativa = 0; tentativa < 30; tentativa++) {
    await page.keyboard.press('Tab');
    if (await alvo.evaluate((elemento) => elemento === document.activeElement)) return;
  }
  throw new Error('O link não recebeu o foco pela tecla Tab');
}

test.beforeAll(async () => {
  await resetPasswords([{ username: 'candidato', password: SENHA_DAS_PERSONAS }]);
});

for (const endereco of [ENDERECO, `${ENDERECO}/`]) {
  test(`sem sessão, ${endereco} passa pelo login e abre a página`, async ({ page }) => {
    await abrirSemSessao(page, endereco);

    await expect(page).toHaveURL(PAGINA);
    await expect(page).toHaveTitle(/Meus agendamentos/);
    await expect(page.getByRole('main')).toContainText('quando forem marcadas');
    const menu = page.getByRole('navigation', { name: 'Navegação principal' });
    await expect(menu.getByRole('link', { name: 'Meus agendamentos' })).toBeVisible();

    await page.reload();
    await expect(titulo(page)).toBeVisible();
    await expect(page).toHaveURL(PAGINA);
  });
}

test('a 320 px passa no axe e leva aos processos só com o teclado', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await abrirSemSessao(page, ENDERECO);

  expect(await horizontalOverflow(page)).toEqual([]);
  const analise = await runAxeWcagAA(page, { exclude: ['vlibras-widget, [vw]'] });
  expect(analise.violations).toEqual([]);
  const link = page.getByRole('main').getByRole('link', { name: 'Ver os processos seletivos' });
  await focarComTab(page, link);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/processos$/);
});
