import { expect, type Locator } from '@playwright/test';

export async function esperarOperacaoEmCurso(dialogo: Locator, frase: string): Promise<void> {
  const fechar = dialogo.getByRole('button', { name: 'Fechar' });
  await expect(fechar).toHaveAttribute('aria-disabled', 'true');
  await expect(fechar).toHaveAccessibleDescription(frase);
}
