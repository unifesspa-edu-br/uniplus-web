import { expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';

export type Carga = {
  processoId: string;
  prazoId: string;
  encerraEm: string;
  nomeDoProcesso: string;
  usernames: string[];
};

function textoPreenchido(valor: unknown): boolean {
  return typeof valor === 'string' && valor.length > 0;
}

function conferirCarga(carga: Carga): void {
  if (
    !carga ||
    ![carga.processoId, carga.prazoId, carga.encerraEm, carga.nomeDoProcesso].every(
      textoPreenchido,
    ) ||
    !Array.isArray(carga.usernames) ||
    carga.usernames.length !== 4 ||
    !carga.usernames.every(textoPreenchido) ||
    new Set(carga.usernames).size !== 4
  ) {
    throw new Error('Preparação de recurso inválida.');
  }
}

export function lerCarga(caminho: string | undefined): Carga {
  if (!caminho) throw new Error('Informe o arquivo de preparação do recurso.');
  const carga = JSON.parse(readFileSync(caminho, 'utf8')) as Carga;
  conferirCarga(carga);
  return carga;
}

export function exigirMensagem(mensagem: string | undefined): string {
  if (!mensagem) throw new Error('A mensagem do impedimento não foi informada.');
  return mensagem;
}

export async function abrirLista(page: Page, carga: Carga, indice: number) {
  await page.goto('/inscricao');
  await page.locator('#username').fill(carga.usernames[indice]);
  await page.locator('#password').fill(SENHA_DAS_PERSONAS);
  await page.locator('#kc-login').click();
  await page.waitForURL(/\/inscricao$/);
  await page
    .getByRole('link', { name: `Ver recursos : ${carga.nomeDoProcesso}`, exact: true })
    .click();
  await expect(page.getByRole('heading', { name: 'Recursos da inscrição' })).toBeVisible();
}
