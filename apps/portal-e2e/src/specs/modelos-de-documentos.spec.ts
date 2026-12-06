import { expect, test, type Page } from '@playwright/test';
import {
  modelos,
  simularModelosDeDocumentos,
  textoDeFalha,
  textoDeVazio,
} from '../support/modelos-de-documentos-simulados';

async function abrir(page: Page, status: number, resposta: unknown): Promise<void> {
  await simularModelosDeDocumentos(page, status, resposta);
  await page.goto('/processos');
  await page.getByRole('link', { name: 'Modelos de documentos' }).click();
}

test('consulta modelos sem login e encontra os arquivos', async ({ page }) => {
  await abrir(page, 200, modelos);
  await expect(page.getByRole('heading', { name: 'Declaração de renda familiar' })).toBeVisible();
  await expect(page.getByText('Modelo para preencher.')).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Baixar Declaração de renda familiar (PDF, 120 KB)' }),
  ).toHaveAttribute('href', 'https://acervo.exemplo/declaracao.pdf');
  await expect(
    page.getByRole('link', { name: 'Baixar Declaração de renda familiar (DOCX, 45 KB)' }),
  ).toHaveAttribute('href', 'https://acervo.exemplo/declaracao.docx');
});

test('informa quando não há modelos', async ({ page }) => {
  await abrir(page, 200, []);
  await expect(page.getByText(textoDeVazio)).toBeVisible();
});

test('orienta uma nova tentativa quando a leitura falha', async ({ page }) => {
  await abrir(page, 503, { title: 'detalhe técnico' });
  await expect(page.getByText('Não foi possível carregar os modelos de documentos')).toBeVisible();
  await expect(page.getByText(textoDeFalha)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
  await expect(page.getByText('detalhe técnico')).toHaveCount(0);
});
