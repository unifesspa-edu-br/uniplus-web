import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Busca o CEP e espera a API responder: com vários testes ao mesmo tempo a consulta passa do prazo
 * de uma conferência de campo.
 */
export async function buscarCepNaApi(page: Page, endereco: Locator, cep: string): Promise<void> {
  await endereco.getByRole('textbox', { name: 'CEP' }).fill(cep);
  const busca = page.waitForResponse(
    (resposta) =>
      resposta.url().endsWith(`/api/cep/${cep}`) && resposta.request().method() === 'GET',
  );
  await endereco.getByRole('button', { name: 'Buscar CEP' }).click();
  expect((await busca).status(), `busca do CEP ${cep}`).toBe(200);
}
