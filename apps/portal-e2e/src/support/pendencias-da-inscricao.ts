import type { Page } from '@playwright/test';

export async function abrirPendencias(page: Page): Promise<void> {
  const botao = page.locator('#inscricao-pendencias-titulo .recolhivel__alternar');
  if ((await botao.getAttribute('aria-expanded')) === 'false') await botao.click();
}
