import { expect, type Locator, type Page } from '@playwright/test';

export function rotuloDaOpcao(page: Page, opcao: Locator): Locator {
  return page.locator('label.radio, label.checkbox').filter({ has: opcao });
}

export async function marcarOpcao(page: Page, opcao: Locator): Promise<void> {
  if (!(await opcao.isChecked())) await rotuloDaOpcao(page, opcao).click();
  await expect(opcao).toBeChecked();
}
