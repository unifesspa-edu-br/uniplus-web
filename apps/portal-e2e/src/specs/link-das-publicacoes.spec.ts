import { simularAutenticacao, simularServicos } from '../support/autenticacao';
import { expect, test } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import {
  simularFalhaComTentativa,
  simularProcessoCompartilhado,
  simularListaDeProcessos,
} from '../support/link-das-publicacoes';

test.beforeEach(async ({ page }) => {
  await simularServicos(page);
  await simularAutenticacao(page);
});

test('abre por URL um processo fora da primeira página, com foco e versão corrigida', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await simularListaDeProcessos(page);
  await simularProcessoCompartilhado(page, true);
  await page.goto('/processos?publicacoes=fora-da-pagina#certames-lista');
  const titulo = page.getByRole('heading', { name: 'Processo fora da página' });
  await expect(titulo).toBeFocused();
  await expect(
    page.getByRole('button', { name: /Ver publicações.*Processo fora da página/ }),
  ).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('link', { name: /Retificação/ })).toHaveAttribute(
    'href',
    'https://acervo.example/retificacao.pdf',
  );
  expect((await runAxeWcagAA(page, { exclude: ['vlibras-widget, [vw]'] })).violations).toEqual([]);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(0);
  for (const rota of ['/', '/desconhecida']) {
    await page.goto(`${rota}?publicacoes=fora-da-pagina`);
    await expect(page).toHaveURL(/\/processos\?publicacoes=fora-da-pagina/);
    await expect(page.getByRole('heading', { name: 'Processo fora da página' })).toBeFocused();
  }
});

test('mostra indisponibilidade para processo não divulgado ou inexistente', async ({ page }) => {
  await simularListaDeProcessos(page);
  await simularProcessoCompartilhado(page, false);
  await page.goto('/processos?publicacoes=fora-da-pagina');
  await expect(page.getByText('Processo indisponível.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Publicações do processo' })).toBeFocused();
  await expect(page.getByRole('button', { name: 'Tentar novamente' })).toHaveCount(0);
  await expect(page.getByRole('searchbox', { name: 'Buscar por edital ou título' })).toBeVisible();
});

test('permite nova tentativa após falha de comunicação', async ({ page }) => {
  await simularListaDeProcessos(page);
  await simularFalhaComTentativa(page);
  await page.goto('/processos?publicacoes=fora-da-pagina');
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(page.getByRole('heading', { name: 'Processo fora da página' })).toBeVisible();
});

test('mantém o conteúdo acessível com zoom e confirma a cópia', async ({
  page,
  context,
  browserName,
}) => {
  await page.setViewportSize({ width: 320, height: 900 });
  // Só o Chromium pede permissão para escrever na área de transferência; os outros recusam o pedido.
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-write']);
  await simularListaDeProcessos(page);
  await simularProcessoCompartilhado(page, true);
  await page.goto('/processos?publicacoes=fora-da-pagina#certames-lista');
  await page.addStyleTag({ content: 'html { font-size: 200%; }' });
  await page
    .getByRole('button', { name: /Copiar link das publicações.*Processo fora da página/ })
    .click();
  await expect(page.getByRole('status').filter({ hasText: 'Link copiado.' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
