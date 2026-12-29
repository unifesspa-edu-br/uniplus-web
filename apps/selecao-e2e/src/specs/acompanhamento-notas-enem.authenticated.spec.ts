import { expect, test, type Page, type Route } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import {
  CAPACIDADES_PADRAO,
  PROCESSO_ID,
  ROTA_DA_TELA,
  simularApi,
  snapshotVigente,
} from '../fixtures/notas-do-enem';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import { conferirFocoVisivel } from '../support/teclado-do-rascunho-acessivel';

const ROTA = `/acompanhamento/processos/${PROCESSO_ID}`;
const SNAPSHOT = new RegExp(`/processos-seletivos/${PROCESSO_ID}/snapshot-vigente$`);
const painel = (page: Page) => page.getByRole('tabpanel', { name: 'Notas' });
const aba = (page: Page) => page.getByRole('tab', { name: 'Notas', exact: true });
const link = (page: Page) => painel(page).getByRole('link', { name: 'Notas do ENEM' });
const status = (page: Page) => painel(page).getByRole('status');

async function abrir(page: Page): Promise<void> {
  await page.goto(ROTA);
  await expect(aba(page)).toBeVisible();
  await aba(page).click();
  await expect(aba(page)).toHaveAttribute('aria-selected', 'true');
}

test('quem tem acesso abre a tela de notas do ENEM pelo link da aba', async ({ page }) => {
  await simularApi(page);
  await abrir(page);
  await expect(status(page)).toHaveText('Acesso às notas confirmado.');
  await expect(link(page)).toHaveAttribute('href', ROTA_DA_TELA);
  await link(page).click();
  await expect(page).toHaveURL(new RegExp(`${ROTA_DA_TELA}$`));
  await expect(page.getByRole('heading', { name: 'Notas do ENEM', level: 1 })).toBeVisible();
});

test('sem capacidade explica quem trata as notas e não oferece o link', async ({ page }) => {
  await simularApi(page, {
    capacidades: {
      ...CAPACIDADES_PADRAO,
      gerarEnvioAoInep: false,
      importarRetornoDoInep: false,
      consultarRetornoDoInep: false,
      consultarEnviosDoInep: false,
      resolverConflitoDoInep: false,
    },
  });
  await abrir(page);
  await expect(status(page)).toHaveText(
    'As notas vêm do INEP e são tratadas pela banca de importação.',
  );
  await expect(link(page)).toHaveCount(0);
});

test('ao reentrar após republicação usa a configuração atual', async ({ page }) => {
  await simularApi(page, { snapshot: snapshotVigente({ etapaDoEnem: false }) });
  await abrir(page);
  await expect(status(page)).toHaveText('Não há informações de Notas disponíveis no momento');
  await page.getByRole('tab', { name: 'Acompanhamento', exact: true }).click();
  await page.route(SNAPSHOT, (route) =>
    route.fulfill({ json: snapshotVigente(), headers: { 'access-control-allow-origin': '*' } }),
  );
  await aba(page).click();
  await expect(status(page)).toHaveText('Acesso às notas confirmado.');
  await expect(link(page)).toBeVisible();
});

test('a resposta anterior não substitui a publicação mais recente', async ({ page }) => {
  await simularApi(page);
  await abrir(page);
  await expect(link(page)).toBeVisible();
  const anteriores: Route[] = [];
  await page.route(
    SNAPSHOT,
    (route) => {
      anteriores.push(route);
    },
    { times: 1 },
  );
  await page.getByRole('tab', { name: 'Acompanhamento', exact: true }).click();
  await aba(page).click();
  await expect.poll(() => anteriores.length).toBe(1);
  await expect(status(page)).toHaveText('Carregando informações das notas...');
  await page.getByRole('tab', { name: 'Acompanhamento', exact: true }).click();
  await aba(page).click();
  await expect(status(page)).toHaveText('Acesso às notas confirmado.');
  const resposta = page.waitForResponse(SNAPSHOT);
  await anteriores[0].fulfill({
    json: snapshotVigente({ etapaDoEnem: false }),
    headers: { 'access-control-allow-origin': '*' },
  });
  await resposta;
  await expect(status(page)).toHaveText('Acesso às notas confirmado.');
  await expect(link(page)).toBeVisible();
});

test('teclado alcança a aba e o link com foco visível', async ({ page }) => {
  await simularApi(page);
  await page.goto(ROTA);
  await tabularAte(page, page.getByRole('tab', { name: 'Acompanhamento', exact: true }));
  await page.keyboard.press('End');
  await page.keyboard.press('ArrowLeft');
  await expect(aba(page)).toBeFocused();
  await conferirFocoVisivel(page);
  await page.keyboard.press('Enter');
  await expect(link(page)).toBeVisible();
  await tabularAte(page, link(page));
  await conferirFocoVisivel(page);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`${ROTA_DA_TELA}$`));
});

test('a região de status e a aba atendem ao axe e cabem em 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await simularApi(page);
  await abrir(page);
  await expect(status(page)).toHaveAttribute('aria-live', 'polite');
  await expect(status(page)).toHaveText('Acesso às notas confirmado.');
  await expect(painel(page).locator('[conteudoDasNotas]')).toHaveAttribute('aria-busy', 'false');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(1);
  expect((await runAxeWcagAA(page)).violations.map((violacao) => violacao.id)).toEqual([]);
});
