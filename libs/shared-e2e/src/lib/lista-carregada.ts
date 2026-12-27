import { expect, type Locator } from '@playwright/test';

const ESPERA_DA_LISTA_CARREGADA_MS = 10_000;

export async function esperarListaCarregada(regiao: Locator): Promise<void> {
  await expect(regiao).toHaveAttribute('aria-busy', 'false', {
    timeout: ESPERA_DA_LISTA_CARREGADA_MS,
  });
}
