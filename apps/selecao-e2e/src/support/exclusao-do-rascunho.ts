import type { Page } from '@playwright/test';

export const botaoExcluir = (page: Page) =>
  page.getByRole('button', { name: 'Excluir', exact: true });
export const dialogoDeExclusao = (page: Page) =>
  page.getByRole('dialog', { name: 'Excluir o processo importado?' });
