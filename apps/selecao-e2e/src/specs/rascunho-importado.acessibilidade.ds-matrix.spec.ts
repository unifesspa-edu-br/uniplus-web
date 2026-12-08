import { expect, test, type Page } from '@playwright/test';
import { PROCESSO_ID } from '../fixtures/processo-da-revisao';
import { escolherArquivoDaImportacao } from '../support/arquivo-da-importacao';
import { conferirAxe } from '../support/cenario-das-regras-de-comprovacao';
import { abrirLista } from '../support/lista-de-rascunhos';
import { NOME, prepararRascunho } from '../support/api-do-rascunho-acessivel';
import { abrirConfirmacao } from '../support/publicacao-do-rascunho-acessivel';
import { medirTransbordoHorizontal } from '../support/rolagem-do-editor';

async function conferirAcessibilidade(page: Page): Promise<void> {
  await conferirAxe(page);
  const medida = await medirTransbordoHorizontal(page);
  expect(medida.documento).toBeLessThanOrEqual(1);
  expect(medida.areaDeTrabalho).toBeLessThanOrEqual(1);
}

async function abrirRascunho(page: Page): Promise<void> {
  await page.goto(`/processo-seletivo/rascunhos/${PROCESSO_ID}`);
  await expect(page.getByRole('heading', { name: NOME, exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Configuração', exact: true })).toBeVisible();
}

async function conferirCausas(page: Page): Promise<void> {
  await expect(page.getByText('Primeira causa')).toBeVisible();
  await expect(page.getByText('Segunda causa')).toBeVisible();
}

async function confirmarPublicacao(page: Page): Promise<void> {
  await abrirConfirmacao(page);
  await page.getByRole('button', { name: 'Publicar processo' }).click();
}

test.describe('Acessibilidade do rascunho importado — matriz DS @ds', () => {
  test('a lista com rascunhos é acessível', async ({ page }, info) => {
    await prepararRascunho(page, info.project.name);
    await abrirLista(page);
    await expect(page.getByRole('link', { name: NOME })).toBeVisible();
    await conferirAcessibilidade(page);
  });

  test('a recusa da importação apresenta todas as causas', async ({ page }, info) => {
    await prepararRascunho(page, info.project.name);
    await abrirLista(page);
    await escolherArquivoDaImportacao(page, '{}');
    await expect(page.getByRole('heading', { name: 'Resultado da importação' })).toBeVisible();
    await conferirCausas(page);
    await conferirAcessibilidade(page);
  });

  test('o arquivo que não contém JSON é recusado de forma acessível', async ({ page }, info) => {
    await prepararRascunho(page, info.project.name);
    await abrirLista(page);
    await escolherArquivoDaImportacao(page, '{');
    await expect(page.getByRole('heading', { name: 'Arquivo recusado' })).toBeVisible();
    await expect(page.getByText(/JSON válido/)).toBeVisible();
    await conferirAcessibilidade(page);
  });

  test('o diagnóstico acompanha a importação até o rascunho', async ({ page }, info) => {
    await prepararRascunho(page, info.project.name, false, { importar: true });
    await abrirLista(page);
    await escolherArquivoDaImportacao(page, '{}');
    await expect(page.getByRole('heading', { name: 'Diagnóstico da importação' })).toBeVisible();
    await conferirCausas(page);
    await expect(page).toHaveURL(`/processo-seletivo/rascunhos/${PROCESSO_ID}`);
    await conferirAcessibilidade(page);
  });

  test('a configuração e a conferência com pendência são acessíveis', async ({ page }, info) => {
    await prepararRascunho(page, info.project.name, true);
    await abrirRascunho(page);
    await expect(page.getByText('Confira o nome')).toBeVisible();
    await conferirAcessibilidade(page);
  });

  test('os campos e impedimentos da publicação são acessíveis', async ({ page }, info) => {
    await prepararRascunho(page, info.project.name);
    await abrirRascunho(page);
    await expect(page.getByRole('heading', { name: 'Publicação', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Publicar', exact: true }).click();
    await expect(page.getByText('Confira as pendências antes de publicar:')).toBeVisible();
    await conferirAcessibilidade(page);
  });
  test('a confirmação da publicação é acessível', async ({ page }, info) => {
    await prepararRascunho(page, info.project.name);
    await abrirRascunho(page);
    await abrirConfirmacao(page);
    await expect(page.getByRole('button', { name: 'Publicar processo' })).toBeVisible();
    await conferirAcessibilidade(page);
  });

  test('a recusa da publicação apresenta todas as causas', async ({ page }, info) => {
    await prepararRascunho(page, info.project.name, false, { statusPublicacao: 422 });
    await abrirRascunho(page);
    await confirmarPublicacao(page);
    await expect(page.getByText('Documento recusado')).toBeVisible();
    await conferirCausas(page);
    await conferirAcessibilidade(page);
  });

  test('o aviso de publicação não confirmada é acessível', async ({ page }, info) => {
    await prepararRascunho(page, info.project.name, false, { statusPublicacao: 503 });
    await abrirRascunho(page);
    await confirmarPublicacao(page);
    await expect(page.getByText(/Publicação não confirmada/)).toBeVisible();
    await conferirAcessibilidade(page);
  });
});
