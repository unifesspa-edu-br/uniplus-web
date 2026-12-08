import { expect, type Page } from '@playwright/test';
import { preencherAtoEPeriodo } from './passos-da-revisao-conformidade';

export async function preencherPublicacao(page: Page): Promise<void> {
  await expect(page.getByRole('button', { name: 'Abrir o edital' })).toBeVisible();
  await preencherAtoEPeriodo(page);
  await page.getByRole('button', { name: 'Atualizar checklist' }).click();
  await expect(page.getByText('Nenhuma pendência estrutural.')).toBeVisible();
}

export async function abrirConfirmacao(page: Page): Promise<void> {
  await preencherPublicacao(page);
  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
}
