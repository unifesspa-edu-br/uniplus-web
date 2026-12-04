import { expect, type Page } from '@playwright/test';
import { simularServicos } from './servicos-simulados-sem-login';

export async function abrirEditor(page: Page): Promise<void> {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await simularServicos(page);
  await page.goto('/demonstracao/editor-de-texto-formatado');
  await expect(
    page.getByRole('heading', { name: 'Demonstração do editor de texto formatado' }),
  ).toBeVisible();
}

export async function colarTexto(page: Page, texto: string): Promise<void> {
  const campo = page.getByRole('textbox', { name: 'Texto do termo' });
  await page.evaluate((conteudo) => navigator.clipboard.writeText(conteudo), texto);
  await campo.focus();
  await page.keyboard.press('ControlOrMeta+V');
  await expect(campo).toHaveValue(texto);
}
