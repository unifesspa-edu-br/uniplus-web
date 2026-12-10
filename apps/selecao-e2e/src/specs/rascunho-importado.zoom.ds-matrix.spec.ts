import {
  botaoImportarDocumentoCorrigido,
  escolherDocumentoCorrigido,
  simularImportacaoCorrigida,
  conferirResultadoDaImportacaoCorrigida,
} from '../support/importacao-do-documento-corrigido';
import { botaoExcluir, dialogoDeExclusao } from '../support/exclusao-do-rascunho';
import { expect, test, type Page } from '@playwright/test';
import { PROCESSO_ID } from '../fixtures/processo-da-revisao';
import { abrirLista, conferirLista } from '../support/lista-de-rascunhos';
import { NOME, prepararRascunho } from '../support/api-do-rascunho-acessivel';
import { conferirLeiaute } from '../support/cenario-das-regras-de-comprovacao';

test('lista, rascunho e publicação mantêm os controles visíveis a 200% @ds', async ({
  page,
}, info) => {
  await prepararRascunho(page, info.project.name);
  await simularImportacaoCorrigida(page);
  await page.setViewportSize({ width: 640, height: 450 });
  await conferirListaEmZoom(page);
  await page.getByRole('link', { name: NOME }).click();
  await expect(page).toHaveURL(`/processo-seletivo/rascunhos/${PROCESSO_ID}`);
  await conferirPublicacaoEmZoom(page);
  await conferirImportacaoCorrigidaEmZoom(page);
  await conferirExclusaoEmZoom(page);
});

async function conferirListaEmZoom(page: Page) {
  await abrirLista(page);
  await aplicarZoom(page);
  await conferirLista(page);
  await conferirLeiaute(page);
}

async function conferirImportacaoCorrigidaEmZoom(page: Page) {
  await expect(botaoImportarDocumentoCorrigido(page)).toBeVisible();
  await conferirLeiaute(page);
  await escolherDocumentoCorrigido(page, '{}');
  await conferirResultadoDaImportacaoCorrigida(page);
  await conferirLeiaute(page);
}

async function conferirExclusaoEmZoom(page: Page) {
  const excluir = botaoExcluir(page);
  await expect(excluir).toBeVisible();
  await excluir.click();
  await expect(dialogoDeExclusao(page)).toBeVisible();
  await conferirLeiaute(page);
}

async function conferirPublicacaoEmZoom(page: Page) {
  await expect(page.getByRole('heading', { name: 'Configuração', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Publicação', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Atualizar checklist' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Publicar', exact: true })).toBeVisible();
  await conferirLeiaute(page);
}

async function aplicarZoom(page: Page) {
  await page.evaluate(() => {
    document.documentElement.style.zoom = '2';
  });
}
