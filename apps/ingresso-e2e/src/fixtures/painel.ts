import { expect, type Page } from '@playwright/test';

/**
 * O título visível do painel e o anúncio dele ao leitor de tela, cada um no seu elemento. Os
 * anúncios vêm de `registrarAnuncios`, chamado antes de abrir a página.
 */
export async function conferirPainelEmPreparacao(
  page: Page,
  anuncios: () => Promise<readonly string[]>,
): Promise<void> {
  const painel = page.locator('ui-empty-state');
  await expect(painel.getByRole('heading', { name: 'Painel em preparação' })).toBeVisible();
  await expect(painel.getByRole('status')).toBeAttached();
  await expect.poll(anuncios).toEqual([expect.stringMatching(/^Painel em preparação\. \S/)]);
}
