import { expect, test, type Locator, type Page } from '@playwright/test';
import { esperarOperacaoEmCurso } from '@uniplus/shared-e2e';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import {
  abrir,
  abrirConjunto,
  abrirIndividual,
  FAVORAVEL,
} from '../support/decisao-da-homologacao-acessivel';

async function conferirFechamento(page: Page, dialogo: Locator): Promise<void> {
  await page.keyboard.press('Escape');
  await expect(dialogo).toBeVisible();
  const fechar = dialogo.getByRole('button', { name: 'Fechar', exact: true });
  await tabularAte(page, fechar);
  await expect(fechar).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialogo).toBeVisible();
  await fechar.dispatchEvent('click');
  await expect(dialogo).toBeVisible();
}

async function conferirParada(dialogo: Locator): Promise<void> {
  const parar = dialogo.getByRole('button', { name: 'Parar depois do pedido atual' });
  await expect(parar).toBeVisible();
  await expect(parar).toBeEnabled();
  await expect(parar).not.toHaveAttribute('aria-disabled');
}

async function preparar(page: Page, envio: Promise<void>, conjunto: boolean): Promise<Locator> {
  await abrir(page, false, envio);
  const dialogo = conjunto ? await abrirConjunto(page) : await abrirIndividual(page, 'Deferir');
  await dialogo.getByLabel('Motivo').selectOption(FAVORAVEL);
  const nome = conjunto ? 'Confirmar deferimento de 2 inscrições' : 'Deferir inscrição';
  await dialogo.getByRole('button', { name: nome, exact: true }).click();
  return dialogo;
}

test.describe('Decisão da homologação em andamento — matriz DS @ds', () => {
  test('explica por que o deferimento individual não fecha durante o envio', async ({ page }) => {
    let liberar!: () => void;
    const envio = new Promise<void>((resolve) => (liberar = resolve));
    try {
      const dialogo = await preparar(page, envio, false);
      await esperarOperacaoEmCurso(dialogo, 'Aguarde o deferimento da inscrição terminar.');
      await conferirFechamento(page, dialogo);
      liberar();
      await expect(dialogo).toBeHidden();
    } finally {
      liberar();
    }
  });

  test('explica por que o deferimento em conjunto não fecha durante o envio', async ({ page }) => {
    let liberar!: () => void;
    const envio = new Promise<void>((resolve) => (liberar = resolve));
    try {
      const dialogo = await preparar(page, envio, true);
      await esperarOperacaoEmCurso(dialogo, 'Aguarde o deferimento das inscrições terminar.');
      await conferirParada(dialogo);
      await conferirFechamento(page, dialogo);
      liberar();
      await expect(dialogo).toBeHidden();
    } finally {
      liberar();
    }
  });
});
