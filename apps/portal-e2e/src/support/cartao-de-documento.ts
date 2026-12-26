import { expect, type Locator, type Page } from '@playwright/test';

/** O cartão de um documento na lista, achado pelo começo do título. */
export const cartao = (page: Page, documento: string): Locator =>
  page.locator('insc-documentos-da-inscricao li.lista-de-documentos__item').filter({
    has: page.getByRole('heading', { level: 4, name: new RegExp(`^${documento}`) }),
  });

export const noCartao = (page: Page, documento: string, texto: string): Locator =>
  cartao(page, documento).getByText(texto, { exact: true });

/** O texto aparece uma única vez no cartão, à vista e fora de trecho escondido do leitor de tela. */
export async function conferirNoCartao(
  page: Page,
  documento: string,
  texto: string,
  timeout?: number,
): Promise<void> {
  const alvo = noCartao(page, documento, texto);
  await expect(alvo).toHaveCount(1, { timeout });
  await expect(alvo).toBeVisible();
  await expect(alvo.locator('xpath=ancestor-or-self::*[@aria-hidden="true"]')).toHaveCount(0);
}
