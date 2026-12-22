import { expect, type Page, type Response } from '@playwright/test';
import { PRAZO_DA_RESPOSTA_DA_API_REAL_MS } from '@uniplus/shared-e2e';
import { rascunhos } from '../fixtures/publicacao-do-rascunho';

export function botaoCadastrarProcesso(pagina: Page) {
  return pagina.getByRole('button', { name: 'Cadastrar processo', exact: true });
}

export function dialogoDeCadastro(pagina: Page) {
  return pagina.getByRole('dialog', { name: 'Cadastrar o processo?' });
}

/** Cadastra o processo pela tela do rascunho, confirmando no diálogo, e devolve a resposta. */
export async function cadastrarOProcesso(pagina: Page, rascunhoId: string): Promise<Response> {
  await botaoCadastrarProcesso(pagina).click();
  const cadastro = pagina.waitForResponse(
    (item) =>
      new URL(item.url()).pathname === `${rascunhos}/${rascunhoId}/cadastro` &&
      item.request().method() === 'POST',
    { timeout: PRAZO_DA_RESPOSTA_DA_API_REAL_MS },
  );
  await dialogoDeCadastro(pagina).getByRole('button', { name: 'Cadastrar', exact: true }).click();
  const resultado = await cadastro;
  expect(resultado.status(), await resultado.text()).toBe(201);
  return resultado;
}
