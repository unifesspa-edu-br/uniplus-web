import { arquivoComTexto } from '../support/arquivo-da-importacao';
import {
  botaoImportarDocumentoCorrigido,
  simularImportacaoCorrigida,
  conferirResultadoDaImportacaoCorrigida,
} from '../support/importacao-do-documento-corrigido';
import { botaoExcluir, dialogoDeExclusao } from '../support/exclusao-do-rascunho';
import { expect, test, type Page } from '@playwright/test';
import { prepararSeletorDeArquivo } from '@uniplus/shared-e2e';
import { PROCESSO_ID } from '../fixtures/processo-da-revisao';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import { abrirLista } from '../support/lista-de-rascunhos';
import {
  NOME,
  novoSeguravelDaLeitura,
  prepararRascunho,
  segurarLeitura,
} from '../support/api-do-rascunho-acessivel';
import { conferirCausasDaPublicacaoRecusada } from '../support/publicacao-do-rascunho-acessivel';
import {
  conferirFocoNoDialogo,
  conferirFocoVisivel,
  preencherPeloTeclado,
} from '../support/teclado-do-rascunho-acessivel';

test('abre o rascunho e recebe a recusa da publicação usando somente o teclado @ds', async ({
  page,
}, info) => {
  await prepararRascunho(page, info.project.name);
  await abrirLista(page);
  const rascunho = page.getByRole('link', { name: NOME });
  await expect(rascunho).toBeVisible();
  await tabularAte(page, rascunho);
  await conferirFocoVisivel(page);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`/processo-seletivo/rascunhos/${PROCESSO_ID}`);
  await expect(page.getByRole('heading', { name: 'Publicação', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Abrir o edital' })).toBeVisible();
  await preencherPeloTeclado(page);
  const publicar = page.getByRole('button', { name: 'Publicar', exact: true });
  await tabularAte(page, publicar);
  await conferirFocoVisivel(page);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await conferirFocoNoDialogo(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(publicar).toBeFocused();
  await conferirFocoVisivel(page);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await tabularAte(page, page.getByRole('button', { name: 'Publicar processo' }));
  const pedido = page.waitForRequest(
    (requisicao) =>
      requisicao.method() === 'POST' &&
      new URL(requisicao.url()).pathname ===
        `/api/selecao/rascunhos-de-processos-seletivos/${PROCESSO_ID}/publicacao`,
  );
  await page.keyboard.press('Enter');
  expect((await pedido).headers()['if-match']).toBe('"1"');
  await conferirCausasDaPublicacaoRecusada(page);
});

async function abrirExclusaoPeloTeclado(page: Page) {
  await tabularAte(page, botaoExcluir(page));
  await conferirFocoVisivel(page);
  await page.keyboard.press('Enter');
  await expect(dialogoDeExclusao(page)).toBeVisible();
  await conferirFocoNoDialogo(page);
}

async function cancelarExclusaoPeloTeclado(page: Page) {
  await page.keyboard.press('Escape');
  await expect(dialogoDeExclusao(page)).toBeHidden();
  await expect(botaoExcluir(page)).toBeFocused();
  await conferirFocoVisivel(page);
  await page.keyboard.press('Enter');
  await expect(dialogoDeExclusao(page)).toBeVisible();
  await tabularAte(page, dialogoDeExclusao(page).getByRole('button', { name: 'Cancelar' }));
  await page.keyboard.press('Enter');
  await expect(dialogoDeExclusao(page)).toBeHidden();
  await expect(botaoExcluir(page)).toBeFocused();
}

test('abre e cancela a exclusão usando somente o teclado @ds', async ({ page }, info) => {
  await prepararRascunho(page, info.project.name);
  await abrirLista(page);
  await tabularAte(page, page.getByRole('link', { name: NOME }));
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`/processo-seletivo/rascunhos/${PROCESSO_ID}`);
  await abrirExclusaoPeloTeclado(page);
  await cancelarExclusaoPeloTeclado(page);
});

async function escolherDocumentoCorrigidoPeloTeclado(page: Page) {
  const escolha = prepararSeletorDeArquivo(page);
  const importar = botaoImportarDocumentoCorrigido(page);
  await expect(importar).toBeEnabled();
  await tabularAte(page, importar);
  await conferirFocoVisivel(page);
  await page.keyboard.press('Tab');
  await expect(botaoExcluir(page)).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(importar).toBeFocused();
  await page.keyboard.press('Enter');
  await (await escolha).setFiles(arquivoComTexto('{}'));
  await conferirResultadoDaImportacaoCorrigida(page);
}

test('importa documento corrigido usando o teclado e foca o resultado @ds', async ({
  page,
}, info) => {
  await prepararRascunho(page, info.project.name);
  await simularImportacaoCorrigida(page);
  await abrirLista(page);
  await tabularAte(page, page.getByRole('link', { name: NOME }));
  await page.keyboard.press('Enter');
  await escolherDocumentoCorrigidoPeloTeclado(page);
});

test('repete a leitura pelo teclado e mantém o foco em «Tentar novamente» @ds', async ({
  page,
}, info) => {
  const seguravel = novoSeguravelDaLeitura();
  await prepararRascunho(page, info.project.name, false, {
    falhaNaLeitura: true,
    seguravelDaLeitura: seguravel,
  });
  await abrirLista(page);
  const rascunho = page.getByRole('link', { name: NOME });
  await expect(rascunho).toBeVisible();
  await tabularAte(page, rascunho);
  await conferirFocoVisivel(page);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`/processo-seletivo/rascunhos/${PROCESSO_ID}`);

  const tentar = page.getByRole('button', { name: 'Tentar novamente' });
  await expect(tentar).toBeVisible();
  await tabularAte(page, tentar);
  await conferirFocoVisivel(page);

  const situacao = page.locator('ui-alerta-nova-tentativa').getByRole('status');

  // A resposta simulada é imediata: segura-se com uma promessa que o teste libera, para a espera
  // ser observável sem tempo fixo.
  segurarLeitura(seguravel);
  await page.keyboard.press('Enter');
  await expect(tentar).toHaveAttribute('aria-disabled', 'true');
  seguravel.liberar();
  await expect(tentar).not.toHaveAttribute('aria-disabled', 'true');
  await expect(situacao).toHaveText('A nova tentativa também falhou.');
  await expect(tentar).toBeFocused();
  await conferirFocoVisivel(page);

  segurarLeitura(seguravel);
  await page.keyboard.press('Space');
  await expect(tentar).toHaveAttribute('aria-disabled', 'true');
  seguravel.liberar();
  await expect(tentar).not.toHaveAttribute('aria-disabled', 'true');
  await expect(tentar).toBeFocused();
  await conferirFocoVisivel(page);
});
