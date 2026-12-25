import { expect, type Page, type Response } from '@playwright/test';
import { PRAZO_DA_RESPOSTA_DA_API_REAL_MS } from '@uniplus/shared-e2e';
import { deslocarData } from '../fixtures/retificacao-da-api';
import { cadastrarOProcesso } from './cadastro-do-processo-do-rascunho';
import { escolherArquivo } from './documento-da-importacao';

export function esperarEnvio(pagina: Page, metodo: string, caminho: string): Promise<Response> {
  return pagina.waitForResponse(
    (item) => item.request().method() === metodo && new URL(item.url()).pathname === caminho,
    { timeout: PRAZO_DA_RESPOSTA_DA_API_REAL_MS },
  );
}

/** Importa o arquivo, cadastra o processo em rascunho e devolve o identificador dele. */
export async function importarECadastrar(pagina: Page, texto: string): Promise<string> {
  const importacao = await escolherArquivo(pagina, texto);
  expect(importacao.status(), await importacao.text()).toBe(201);
  const { id } = (await importacao.json()) as { id: string };
  await cadastrarOProcesso(pagina, id);
  await expect(pagina).toHaveURL(new RegExp(`/processo-seletivo/${id}$`));
  return id;
}

export async function adiarOFimDaUltimaFase(pagina: Page): Promise<void> {
  const fases = pagina.locator('.fase-alternar');
  await expect(fases.first()).toBeVisible();
  const ultima = (await fases.count()) - 1;
  await fases.nth(ultima).click();
  const fim = pagina.locator(`#cr-fim-${ultima}`);
  await expect(fim).not.toHaveValue('');
  await fim.fill(deslocarData(await fim.inputValue(), 1));
}
