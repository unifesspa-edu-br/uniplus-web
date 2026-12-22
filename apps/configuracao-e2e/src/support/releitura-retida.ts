import { expect, type Locator, type Page } from '@playwright/test';
import { reter } from './escritas-retidas';

/**
 * Retém as consultas seguintes à rota até `liberar`, que as entrega ao mock já registrado. Chamar
 * depois de a primeira consulta ter sido respondida.
 */
export async function reterAReleitura(page: Page, rota: RegExp): Promise<() => void> {
  const { retida, liberar } = reter();
  await page.route(rota, async (route) => {
    await retida;
    await route.fallback();
  });
  return liberar;
}

/** Aciona com Enter e com Espaço o controle indisponível, que recebe e mantém o foco. */
export async function acionarPeloTeclado(controle: Locator, motivo: string): Promise<void> {
  await expect(controle).toHaveAttribute('aria-disabled', 'true');
  await expect(controle).toHaveAccessibleDescription(motivo);
  await controle.focus();
  await expect(controle).toBeFocused();
  await controle.press('Enter');
  await controle.press('Space');
  await expect(controle).toBeFocused();
}
