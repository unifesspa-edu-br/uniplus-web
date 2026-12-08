import * as fs from 'node:fs';
import { expect, type Page } from '@playwright/test';
import type { TipoModelo } from './modelo-publicacao-dados';

export const PDF_MODELO = 'apps/regressao-e2e/dados/edital-de-teste.pdf';

/** Cada chamada usa um contexto novo: sempre há login, depois de a página dele aparecer. */
export async function entrar(
  page: Page,
  url: string,
  usuario: string,
  senha: string,
): Promise<void> {
  await page.goto(url);
  const campo = page.locator('#username');
  const botao = page.getByRole('button', { name: /entrar/i }).first();
  await expect(campo.or(botao).first()).toBeVisible({ timeout: 60000 });
  if (!(await campo.isVisible())) await botao.click();
  await autenticar(page, url, usuario, senha);
  if (!page.url().startsWith(url)) await page.goto(url);
}

async function autenticar(page: Page, url: string, usuario: string, senha: string): Promise<void> {
  await page.locator('#username').fill(usuario);
  await page.locator('#password').fill(senha);
  await page.locator('#kc-login').click();
  await page.waitForURL((atual) => atual.origin === new URL(url).origin, { timeout: 60000 });
}

export async function preencherModelo(page: Page, tipo: TipoModelo, nome: string): Promise<void> {
  await page.getByRole('textbox', { name: 'Nome do modelo' }).fill(nome);
  await page.getByRole('textbox', { name: 'Descrição' }).fill('Modelo de regressão.');
  await page.getByRole('combobox', { name: 'Tipo de documento' }).fill(tipo.nome);
  await page.getByRole('option', { name: `${tipo.nome} (${tipo.codigo})`, exact: true }).click();
  await page
    .getByLabel('Adicionar arquivo', { exact: true })
    .and(page.locator('ui-file-upload input[type="file"]'))
    .setInputFiles(PDF_MODELO);
}

export async function ativarModelo(page: Page): Promise<void> {
  await expect(page.getByRole('button', { name: 'Abrir arquivo PDF' })).toBeVisible({
    timeout: 180000,
  });
  await page.getByRole('button', { name: 'Ativar modelo' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Ativar modelo' });
  await expect(dialogo.getByText('Não há outro modelo ativo', { exact: false })).toBeVisible();
  await dialogo.getByRole('button', { name: 'Ativar', exact: true }).click();
  await expect(page.getByText('Situação: Ativo', { exact: true }).first()).toBeVisible();
}

export async function conferirModelo(page: Page, tipo: TipoModelo, nome: string): Promise<void> {
  await expect(page.getByText('Carregando o processo seletivo')).toBeHidden({ timeout: 90000 });
  await page
    .getByRole('button', { name: /^Cronograma/ })
    .first()
    .click();
  const guardado = detalheComModelo(page, tipo, nome);
  await expect(guardado).toBeVisible();
  await baixarModelo(page, guardado);
}

async function baixarModelo(page: Page, guardado: ReturnType<Page['locator']>): Promise<void> {
  const link = guardado
    .getByRole('region', { name: 'Modelo guardado na publicação' })
    .getByRole('link', { name: /Baixar o modelo/ })
    .first();
  const download = page.waitForEvent('download');
  await link.click();
  const arquivo = await download;
  const caminho = await arquivo.path();
  expect(fs.readFileSync(caminho).equals(fs.readFileSync(PDF_MODELO))).toBe(true);
}

function detalheComModelo(page: Page, tipo: TipoModelo, nome: string) {
  const detalhe = page.getByRole('group', { name: `Detalhe de ${tipo.nome}` });
  const modelo = page
    .getByRole('region', { name: 'Modelo guardado na publicação' })
    .getByText(nome);
  return detalhe.filter({ has: modelo }).first();
}
