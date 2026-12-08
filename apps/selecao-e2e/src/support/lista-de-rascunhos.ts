import { expect, type Page } from '@playwright/test';
import { rascunhos } from '../fixtures/publicacao-do-rascunho';
import { CORS_HEADERS } from './api-da-revisao';
import { responder } from './responder';

export async function responderListaDeRascunhosVazia(page: Page): Promise<void> {
  await responder(page, new RegExp(`${rascunhos}(\\?.*)?$`), [], CORS_HEADERS);
}

export async function abrirLista(page: Page): Promise<void> {
  await page.goto('/processo-seletivo');
  await conferirLista(page);
}

export async function conferirLista(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { name: 'Rascunhos importados' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Importar documento' })).toBeVisible();
}
