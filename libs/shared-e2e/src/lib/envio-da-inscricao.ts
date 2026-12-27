import { expect, type Locator, type Page } from '@playwright/test';

export type EnvioDaInscricao = 'primeiro' | 'reenvio' | 'reenvio-com-alteracao';

const nomesDoBotaoDeEnvio: Record<EnvioDaInscricao, string> = {
  primeiro: 'Enviar inscrição',
  reenvio: 'Reenviar inscrição',
  'reenvio-com-alteracao': 'Enviar as alterações',
};

export function botaoDeEnvio(page: Page, envio: EnvioDaInscricao = 'primeiro'): Locator {
  return page.getByRole('button', { name: nomesDoBotaoDeEnvio[envio], exact: true });
}

async function abrirUltimo(formularios: Locator): Promise<void> {
  const ultimo = formularios.getByRole('button').last();
  await ultimo.click();
  await expect(ultimo).toHaveAttribute('aria-current', 'step');
}

export async function irAoUltimoPasso(
  page: Page,
  envio: EnvioDaInscricao = 'primeiro',
): Promise<void> {
  const formularios = page.getByRole('navigation', { name: 'Formulários da inscrição' });
  if (await formularios.isVisible()) await abrirUltimo(formularios);
  const passos = page.getByRole('navigation', { name: /Passos da inscrição|Seções do formulário/ });
  await passos.getByRole('button').last().click();
  await expect(botaoDeEnvio(page, envio)).toBeVisible();
}

export async function enviarPeloTeclado(
  page: Page,
  envio: EnvioDaInscricao = 'primeiro',
): Promise<void> {
  await irAoUltimoPasso(page, envio);
  const enviar = botaoDeEnvio(page, envio);
  await expect(enviar).toBeEnabled();
  await enviar.focus();
  await expect(enviar).toBeFocused();
  await page.keyboard.press('Enter');
}

export async function esperarComprovanteDoEnvio(page: Page): Promise<void> {
  await expect(page).toHaveURL(/\/inscricao\/comprovante\/[^/]+\/\d+$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Comprovante de inscrição' }),
  ).toBeVisible();
}
