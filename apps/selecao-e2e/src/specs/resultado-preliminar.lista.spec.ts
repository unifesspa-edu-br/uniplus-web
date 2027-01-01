import { expect, test, type Locator, type Page } from '@playwright/test';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';

import {
  abrirConferenciaComLista,
  ARQUIVO_DA_LISTA,
  LISTA_PRONTA,
  LISTA_VELHA,
  RECUSAS_DO_FECHAMENTO,
} from '../support/api-da-lista-da-chamada';
import { conferirTelaEmCadaLargura } from '../support/api-das-publicacoes-da-fase';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import { resetPasswords } from '../support/keycloak-login';
import { conferirFocoVisivel } from '../support/teclado-do-rascunho-acessivel';
import { instalarPreferencia } from '../support/tema';

/** Fechamento da lista do resultado preliminar de uma chamada, com a API simulada. */

test.beforeAll(async () => {
  await resetPasswords([{ username: 'admin', password: SENHA_DAS_PERSONAS }]);
});

const titulo = (page: Page) => page.getByRole('heading', { name: 'Lista da chamada' });
const fechar = (page: Page) => page.getByRole('button', { name: 'Fechar a lista' });
const baixar = (page: Page) => page.getByRole('button', { name: `Baixar ${ARQUIVO_DA_LISTA}` });
const SEM_CONFIRMACAO = 'Não recebemos a confirmação. Confira a situação antes de tentar de novo.';

async function acionarPeloTeclado(page: Page, alvo: Locator): Promise<void> {
  await tabularAte(page, alvo);
  await conferirFocoVisivel(page);
  await page.keyboard.press('Enter');
}

test('pelo teclado, fecha a lista, acompanha a geração e abre o arquivo', async ({ page }) => {
  const pedidos = await abrirConferenciaComLista(page);
  await expect(page.getByText('A lista ainda não foi fechada.')).toBeVisible();

  await acionarPeloTeclado(page, fechar(page));

  await expect(titulo(page)).toBeFocused();
  await expect(page.getByText('O fechamento da lista está em andamento.')).toBeVisible();
  await expect(page.getByText('Situação da lista: Pronto.')).toBeVisible({ timeout: 15_000 });
  expect(pedidos.chaves).toHaveLength(1);
  const download = page.waitForEvent('download');
  await acionarPeloTeclado(page, baixar(page));
  expect((await download).suggestedFilename()).toBe(ARQUIVO_DA_LISTA);
  await expect(baixar(page)).toBeFocused();
});

test('mostra juntas as recusas do fechamento', async ({ page }) => {
  await abrirConferenciaComLista(page, { fechamento: 'recusa' });

  await fechar(page).click();

  const recusa = page.getByRole('alert').filter({ hasText: 'Não foi possível fechar a lista' });
  for (const { message } of RECUSAS_DO_FECHAMENTO) await expect(recusa).toContainText(message);
  await expect(titulo(page)).toBeFocused();
  await conferirTelaEmCadaLargura(page);
});

test('sem resposta, avisa e repete o pedido com a mesma chave', async ({ page }) => {
  const pedidos = await abrirConferenciaComLista(page, { fechamento: 'sem-resposta' });

  await fechar(page).click();
  await expect(page.getByText(SEM_CONFIRMACAO)).toBeVisible();
  await expect(fechar(page)).not.toHaveAttribute('aria-disabled', 'true');
  await fechar(page).click();

  await expect.poll(() => pedidos.chaves.length).toBe(2);
  expect(pedidos.chaves[1]).toBe(pedidos.chaves[0]);
});

test('a lista que ficou velha explica e oferece fechar de novo', async ({ page }) => {
  await abrirConferenciaComLista(page, { lista: LISTA_PRONTA, impedimentos: [LISTA_VELHA] });

  await expect(page.getByText(/Feche a lista de novo e colha novas assinaturas/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Fechar a lista de novo' })).toBeVisible();
  await expect(baixar(page)).toHaveCount(0);
  await conferirTelaEmCadaLargura(page);
});

test('quem não pode abrir os arquivos lê o motivo', async ({ page }) => {
  const cenario = { lista: LISTA_PRONTA, contaPodeAbrirArquivos: false };
  await abrirConferenciaComLista(page, cenario);

  await expect(page.getByText('A sua conta não pode abrir os arquivos desta lista.')).toBeVisible();
  await expect(baixar(page)).toHaveCount(0);
  await conferirTelaEmCadaLargura(page);
});

for (const tema of ['light', 'contrast'] as const) {
  test(`a lista com arquivo cabe em 320 px no tema ${tema}`, async ({ page }) => {
    await instalarPreferencia(page, tema);
    await abrirConferenciaComLista(page, { lista: LISTA_PRONTA });

    await expect(baixar(page)).toBeVisible();
    await conferirTelaEmCadaLargura(page);
  });
}
