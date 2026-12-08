import { expect, type Page } from '@playwright/test';

export async function abrirLista(page: Page): Promise<void> {
  await page.goto('/processo-seletivo');
  await conferirLista(page);
}

export async function conferirLista(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { name: 'Rascunhos importados' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Importar documento' })).toBeVisible();
}
