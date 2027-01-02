import { expect, test, type Locator, type Page } from '@playwright/test';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';

import {
  abrirConferenciaComLista,
  ARQUIVO_DA_LISTA,
  LISTA_PRONTA,
  LISTA_VELHA,
  RECUSAS_DO_FECHAMENTO,
} from '../support/api-da-lista-da-chamada';
import { pdfAssinado, RECUSA_DA_CONFIRMACAO } from '../support/envio-dos-assinados';
import { conferirTelaEmCadaLargura } from '../support/api-das-publicacoes-da-fase';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import { resetPasswords } from '../support/keycloak-login';
import { conferirFocoVisivel } from '../support/teclado-do-rascunho-acessivel';
import { instalarPreferencia } from '../support/tema';

/** A lista do resultado preliminar de uma chamada, do fechamento ao assinado, com a API simulada. */

test.beforeAll(async () => {
  await resetPasswords([{ username: 'admin', password: SENHA_DAS_PERSONAS }]);
});

const titulo = (page: Page) => page.getByRole('heading', { name: 'Lista da chamada' });
const fechar = (page: Page) => page.getByRole('button', { name: 'Fechar a lista' });
const baixar = (page: Page) => page.getByRole('button', { name: `Baixar ${ARQUIVO_DA_LISTA}` });
const SEM_CONFIRMACAO = 'Não recebemos a confirmação. Confira a situação antes de tentar de novo.';
const SEM_ABERTURA = 'A sua conta não pode abrir os arquivos desta lista.';
const HOUVE_MUDANCA = /Houve mudança nas avaliações depois do fechamento/;
const ENVIO_COM_LISTA_VELHA = {
  type: 'about:blank',
  title: 'Documento do resultado desatualizado',
  status: 422,
  code: LISTA_VELHA.codigo,
  traceId: 'teste',
};
const SUBSTITUI = /Um novo envio o substitui depois de confirmado/;
const campo = (page: Page) => page.getByLabel(`Arquivo assinado de ${ARQUIVO_DA_LISTA}`);
const enviar = (page: Page) =>
  page.getByRole('button', { name: `Enviar assinado de ${ARQUIVO_DA_LISTA}` });
const abrirAssinado = (page: Page) =>
  page.getByRole('button', { name: `Abrir assinado de ${ARQUIVO_DA_LISTA}` });
const confirmado = (page: Page) => page.getByText('Último envio: Confirmado');
/** Só aparece quando a tela já releu o envio que acabou de fazer. */
const recebido = (page: Page) =>
  page.locator('sel-assinado-da-parte').getByText('Recebido', { exact: true });

async function enviarAssinado(page: Page): Promise<void> {
  await campo(page).setInputFiles(pdfAssinado('lista-assinada.pdf'));
  await enviar(page).click();
}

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

  // A mesma orientação aparece no que impede publicar: aqui vale a do aviso da lista.
  const daLista = page.locator('sel-lista-da-chamada');
  await expect(daLista.getByText(/Feche a lista de novo e colha novas assinaturas/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Fechar a lista de novo' })).toBeVisible();
  await expect(baixar(page)).toHaveCount(0);
  await conferirTelaEmCadaLargura(page);
});

test('quem não pode abrir os arquivos lê o motivo', async ({ page }) => {
  const cenario = { lista: LISTA_PRONTA, contaPodeAbrirArquivos: false };
  await abrirConferenciaComLista(page, cenario);

  await expect(page.getByText(SEM_ABERTURA)).toBeVisible();
  await expect(baixar(page)).toHaveCount(0);
  await conferirTelaEmCadaLargura(page);
});

test('pelo teclado, envia o assinado e confirma', async ({ page }) => {
  const pedidos = await abrirConferenciaComLista(page, { lista: LISTA_PRONTA });
  const escolha = page.waitForEvent('filechooser');

  await acionarPeloTeclado(page, campo(page));
  await (await escolha).setFiles(pdfAssinado('lista-assinada.pdf'));
  await acionarPeloTeclado(page, enviar(page));

  await expect(recebido(page)).toBeVisible({ timeout: 15_000 });
  await expect(confirmado(page)).toBeVisible();
  await expect(page.getByText(SUBSTITUI)).toBeVisible();
  await expect(abrirAssinado(page)).toBeVisible();
  expect(pedidos.assinados.enviados).toHaveLength(1);
  await conferirTelaEmCadaLargura(page);
});

test('mostra a recusa da confirmação junto ao arquivo e aceita nova tentativa', async ({
  page,
}) => {
  const pedidos = await abrirConferenciaComLista(page, { lista: LISTA_PRONTA });
  pedidos.assinados.recusarConfirmacao.add(1);

  await enviarAssinado(page);

  const parte = page.locator('sel-assinado-da-parte');
  await expect(parte.getByText(RECUSA_DA_CONFIRMACAO).first()).toBeVisible();
  await expect(campo(page)).toBeFocused();
  await expect(campo(page)).toHaveAttribute('aria-invalid', 'true');
  await conferirTelaEmCadaLargura(page);
  await enviar(page).click();
  await expect(recebido(page)).toBeVisible({ timeout: 15_000 });
  expect(pedidos.assinados.enviados).toHaveLength(2);
});

test('a lista recusada como desatualizada sai e, fechada de novo, recebe o envio', async ({
  page,
}) => {
  const pedidos = await abrirConferenciaComLista(page, { lista: LISTA_PRONTA });
  pedidos.assinados.recusarEnvio.add(1);
  pedidos.assinados.problemaDoEnvio = ENVIO_COM_LISTA_VELHA;

  await enviarAssinado(page);

  await expect(page.getByText(HOUVE_MUDANCA)).toBeVisible();
  await expect(campo(page)).toHaveCount(0);
  await expect(titulo(page)).toBeFocused();
  await conferirTelaEmCadaLargura(page);
  await page.getByRole('button', { name: 'Fechar a lista de novo' }).click();
  await expect(page.getByText(HOUVE_MUDANCA)).toHaveCount(0);
  const envio = page.waitForRequest(/lista-2\/arquivos\/arquivo-1\/assinado$/);
  await enviarAssinado(page);
  await envio;
  await expect(recebido(page)).toBeVisible({ timeout: 15_000 });
});

test('substitui o assinado em uso e abre o novo', async ({ page }) => {
  const cenario = { lista: LISTA_PRONTA, jaAssinada: true };
  const pedidos = await abrirConferenciaComLista(page, cenario);
  await expect(page.getByText(SUBSTITUI)).toBeVisible();

  await enviarAssinado(page);
  await expect(recebido(page)).toBeVisible({ timeout: 15_000 });
  const download = page.waitForEvent('download');
  await abrirAssinado(page).click();

  expect((await download).suggestedFilename()).toBe('lista-da-chamada-assinada.pdf');
  expect(pedidos.abertos).toEqual([pedidos.assinados.enviados[0]]);
});

test('quem não pode abrir os arquivos envia o assinado, sem abri-lo', async ({ page }) => {
  const cenario = { lista: LISTA_PRONTA, contaPodeAbrirArquivos: false };
  const pedidos = await abrirConferenciaComLista(page, cenario);

  await enviarAssinado(page);

  await expect(recebido(page)).toBeVisible({ timeout: 15_000 });
  expect(pedidos.assinados.enviados).toHaveLength(1);
  await expect(page.getByText(SUBSTITUI)).toBeVisible();
  await expect(page.getByText(SEM_ABERTURA)).toBeVisible();
  await expect(abrirAssinado(page)).toHaveCount(0);
});

for (const tema of ['light', 'dark', 'contrast'] as const) {
  test(`a lista com arquivo cabe em 320 px no tema ${tema}`, async ({ page }) => {
    await instalarPreferencia(page, tema);
    await abrirConferenciaComLista(page, { lista: LISTA_PRONTA });

    await expect(baixar(page)).toBeVisible();
    await conferirTelaEmCadaLargura(page);
  });
}
