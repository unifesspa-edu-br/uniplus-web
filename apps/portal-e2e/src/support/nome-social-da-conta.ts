import { expect, type Locator, type Page } from '@playwright/test';

export const nomeSocialDaConta = (page: Page): Locator =>
  page.getByRole('group', { name: /^Nome social/ });

export async function conferirNomeSocialDaConta(page: Page, nome: string | null): Promise<void> {
  const grupo = nomeSocialDaConta(page);
  const valor = grupo.getByText(nome || 'Nenhum nome social cadastrado no seu perfil.', {
    exact: true,
  });
  await expect(grupo).toBeVisible();
  await expect(valor).toBeVisible();
  await expect(valor).toHaveJSProperty('isContentEditable', false);
  await expect(grupo.locator('input, textarea, select')).toHaveCount(0);
  await expect(grupo.getByText(/^Vem da sua conta e não pode ser alterado aqui\./)).toBeVisible();
  // A orientação também precisa chegar a quem usa leitor de tela.
  await expect(grupo).toHaveAccessibleDescription(
    /^Vem da sua conta e não pode ser alterado aqui\./,
  );
}
