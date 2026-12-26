import { expect, test, type Locator, type Page } from '@playwright/test';
import { mockPermissoesEfetivas, runAxeWcagAA } from '@uniplus/shared-e2e';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import { PERMISSOES_DO_LEANDRO } from '../support/permissoes';
import { responder } from '../support/responder';
import { medirTransbordoHorizontal } from '../support/rolagem-do-editor';
import { conferirFocoVisivel } from '../support/teclado-do-rascunho-acessivel';
import { instalarPreferencia } from '../support/tema';

const CABECALHOS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  'access-control-allow-headers': 'authorization, accept',
};

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await responder(page, /\/api\//, [], CABECALHOS);
  await mockPermissoesEfetivas(page, PERMISSOES_DO_LEANDRO);
  await instalarPreferencia(page, 'light');
  await page.goto('/processo-seletivo/novo');
  await expect(page.getByRole('heading', { name: 'Passo 1: Tipo do processo' })).toBeVisible();
  await expect(
    page.getByText('Não há tipos de processo ativos disponíveis no momento.'),
  ).toBeVisible();
});

async function abrirPeloTeclado(page: Page, botao: Locator, dialogo: Locator): Promise<void> {
  await expect(botao).toBeVisible();
  await tabularAte(page, botao);
  await expect(botao).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialogo).toBeVisible();
}

async function conferirRetorno(page: Page, botao: Locator, dialogo: Locator): Promise<void> {
  await expect(dialogo).toBeHidden();
  await expect(botao).toBeVisible();
  await expect(botao).toBeFocused();
  await expect(botao).toBeInViewport();
  await conferirFocoVisivel(page);
}

test('fecha o menu com Escape e com o botão, devolvendo o foco visível', async ({ page }) => {
  const botao = page.getByRole('button', { name: 'Abrir menu', exact: true });
  const dialogo = page.getByRole('dialog', { name: 'Menu de navegação' });
  await abrirPeloTeclado(page, botao, dialogo);
  await page.keyboard.press('Escape');
  await conferirRetorno(page, botao, dialogo);
  await abrirPeloTeclado(page, botao, dialogo);
  const fechar = dialogo.getByRole('button', { name: 'Fechar', exact: true });
  await expect(fechar).toBeVisible();
  await expect(fechar).toBeFocused();
  await page.keyboard.press('Enter');
  await conferirRetorno(page, botao, dialogo);
});

test('ao alargar a tela, fechar o menu leva o foco ao conteúdo', async ({ page }) => {
  const botao = page.getByRole('button', { name: 'Abrir menu', exact: true });
  const dialogo = page.getByRole('dialog', { name: 'Menu de navegação' });
  await abrirPeloTeclado(page, botao, dialogo);
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.locator('.sidebar-toggle--compacto')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();
  await expect(page.getByRole('main')).toBeVisible();
  await expect(page.getByRole('main')).toBeFocused();
});

test('fecha a lista de etapas e devolve o foco visível à barra', async ({ page }) => {
  const barra = page.getByRole('button', { name: /Abrir lista de etapas/ });
  const dialogo = page.getByRole('dialog', { name: 'Etapas do cadastro' });
  await abrirPeloTeclado(page, barra, dialogo);
  await page.keyboard.press('Escape');
  await conferirRetorno(page, barra, dialogo);
  await abrirPeloTeclado(page, barra, dialogo);
  const fechar = dialogo.getByRole('button', { name: 'Fechar lista de etapas' });
  await expect(fechar).toBeVisible();
  await expect(fechar).toBeFocused();
  await page.keyboard.press('Enter');
  await conferirRetorno(page, barra, dialogo);
});

test('escolher a etapa atual leva o foco ao título', async ({ page }) => {
  const barra = page.getByRole('button', { name: /Abrir lista de etapas/ });
  const dialogo = page.getByRole('dialog', { name: 'Etapas do cadastro' });
  await abrirPeloTeclado(page, barra, dialogo);
  const atual = dialogo.getByRole('button', { name: 'Tipo do processo' });
  await expect(atual).toBeVisible();
  await tabularAte(page, atual);
  await page.keyboard.press('Enter');
  await expect(dialogo).toBeHidden();
  const titulo = page.getByRole('heading', { name: 'Passo 1: Tipo do processo' });
  await expect(titulo).toBeVisible();
  await expect(titulo).toBeFocused();
  await expect(titulo).toBeInViewport();
});

test('ao alargar a tela, fechar a lista leva o foco à etapa atual', async ({ page }) => {
  const barra = page.getByRole('button', { name: /Abrir lista de etapas/ });
  const dialogo = page.getByRole('dialog', { name: 'Etapas do cadastro' });
  await abrirPeloTeclado(page, barra, dialogo);
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.locator('.step-bar')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();
  const atual = page
    .getByRole('navigation', { name: 'Etapas do cadastro' })
    .locator('[aria-current="step"]');
  await expect(atual).toBeVisible();
  await expect(atual).toBeFocused();
  await expect(atual).toBeInViewport();
});

test('a lista aberta atende à acessibilidade automática e cabe em 320 px', async ({ page }) => {
  const barra = page.getByRole('button', { name: /Abrir lista de etapas/ });
  const dialogo = page.getByRole('dialog', { name: 'Etapas do cadastro' });
  await abrirPeloTeclado(page, barra, dialogo);
  expect((await runAxeWcagAA(page)).violations.map((violacao) => violacao.id)).toEqual([]);
  const medida = await medirTransbordoHorizontal(page);
  expect(medida.documento).toBeLessThanOrEqual(1);
  expect(medida.areaDeTrabalho).toBeLessThanOrEqual(1);
});
