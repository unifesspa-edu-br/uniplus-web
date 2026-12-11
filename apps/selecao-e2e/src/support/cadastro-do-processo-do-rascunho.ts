import type { Page } from '@playwright/test';

export function botaoCadastrarProcesso(pagina: Page) {
  return pagina.getByRole('button', { name: 'Cadastrar processo', exact: true });
}

export function dialogoDeCadastro(pagina: Page) {
  return pagina.getByRole('dialog', { name: 'Cadastrar o processo?' });
}
