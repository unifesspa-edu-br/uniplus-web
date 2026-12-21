import { expect, test, type Locator, type Page } from '@playwright/test';
import { esperarOperacaoEmCurso } from '@uniplus/shared-e2e';
import { PROCESSO_ID } from '../fixtures/processo-da-revisao';
import { prepararRascunho } from '../support/api-do-rascunho-acessivel';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import { abrirConfirmacao } from '../support/publicacao-do-rascunho-acessivel';

async function conferirFechamento(page: Page, dialogo: Locator): Promise<void> {
  await page.keyboard.press('Escape');
  await expect(dialogo).toBeVisible();
  const fechar = dialogo.getByRole('button', { name: 'Fechar' });
  await tabularAte(page, fechar);
  await expect(fechar).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialogo).toBeVisible();
  await dialogo.getByRole('button', { name: 'Voltar e corrigir' }).dispatchEvent('click');
  await expect(dialogo).toBeVisible();
}

async function prepararConfirmacao(
  page: Page,
  projeto: string,
  segurarPublicacao: Promise<void>,
): Promise<Locator> {
  await prepararRascunho(page, projeto, false, { segurarPublicacao });
  await page.goto(`/processo-seletivo/rascunhos/${PROCESSO_ID}`);
  await abrirConfirmacao(page);
  return page.getByRole('dialog', { name: 'Confirmar a publicação do processo seletivo' });
}

test.describe('Publicação do rascunho em andamento — matriz DS @ds', () => {
  test('explica por que a confirmação não fecha durante a publicação', async ({ page }, info) => {
    let liberar!: () => void;
    const segurarPublicacao = new Promise<void>((resolve) => (liberar = resolve));
    const dialogo = await prepararConfirmacao(page, info.project.name, segurarPublicacao);
    await dialogo.getByRole('button', { name: 'Publicar processo' }).click();
    try {
      await esperarOperacaoEmCurso(dialogo, 'Aguarde a publicação do processo terminar.');
      await expect(dialogo.getByRole('button', { name: 'Publicando…' })).toBeVisible();
      await conferirFechamento(page, dialogo);
    } finally {
      liberar();
    }
  });
});
