import type { Page } from '@playwright/test';

export async function avancarParaProximaSecao(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Avançar para / }).click();
}
