import { expect, test, type Page } from '@playwright/test';
import { simularServicos } from '../support/servicos-simulados-sem-login';

const modelos = [
  {
    nome: 'Declaração de renda familiar',
    descricao: 'Modelo para preencher.',
    tipoDeDocumento: 'Comprovante de renda',
    codigoDoTipoDeDocumento: 'COMPROVANTE_RENDA',
    arquivos: [
      { formato: 'PDF', tamanhoEmBytes: 122880, endereco: 'https://acervo.exemplo/declaracao.pdf' },
      {
        formato: 'DOCX',
        tamanhoEmBytes: 46080,
        endereco: 'https://acervo.exemplo/declaracao.docx',
      },
    ],
  },
];

async function abrir(page: Page, status: number, resposta: unknown): Promise<void> {
  await simularServicos(page);
  await page.route('**/api/configuracao/modelos-documento', (route) => {
    expect(route.request().headers()['authorization']).toBeUndefined();
    return route.fulfill({
      status,
      json: resposta,
      headers: { 'access-control-allow-origin': '*' },
    });
  });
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
  await expect(page.getByText('Ainda não há modelos de documentos disponíveis')).toBeVisible();
});

test('orienta uma nova tentativa quando a leitura falha', async ({ page }) => {
  await abrir(page, 503, { title: 'detalhe técnico' });
  await expect(page.getByText('Não foi possível carregar os modelos de documentos')).toBeVisible();
  await expect(page.getByText('Verifique sua conexão e tente novamente.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
  await expect(page.getByText('detalhe técnico')).toHaveCount(0);
});
