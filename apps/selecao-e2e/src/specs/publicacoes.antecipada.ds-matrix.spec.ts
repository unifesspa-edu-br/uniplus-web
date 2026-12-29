import { expect, test, type Page } from '@playwright/test';
import { PROCESSO_ID } from '../fixtures/processo-da-revisao';
import { PublicacoesSimuladas } from '../support/api-das-publicacoes-da-fase';
import { arquivoPdf, conferirArquivosVerificados } from '../support/envio-de-arquivos-na-tela';
import { marcarOpcao } from '../support/opcoes-do-design-system';

async function prepararPublicacao(page: Page): Promise<PublicacoesSimuladas> {
  const api = new PublicacoesSimuladas(['selecao:documentos-da-fase:publicar']);
  api.inicioDaFase = '2099-02-10T12:00:00Z';
  await api.instalar(page);
  await page.goto(`/processo-seletivo/${PROCESSO_ID}/publicacoes`);
  await page.getByRole('button', { name: 'Publicar Resultado da inscrição' }).click();
  await page.locator('#pub-assinante').fill('Pró-reitoria de Ensino');
  await page.locator('#pub-principal').setInputFiles(arquivoPdf('resultado-ficticio.pdf'));
  await conferirArquivosVerificados(page, 'Documento principal', 1);
  await marcarOpcao(page, page.locator('#pub-politica'));
  await page.locator('button[form="pub-form"]').click();
  return api;
}

test('publica resultado antes da data após confirmação expressa', async ({ page }) => {
  const api = await prepararPublicacao(page);
  const dialogo = page.getByRole('dialog', { name: 'Publicar o documento?', exact: true });
  const confirmacao = dialogo.getByRole('checkbox', {
    name: 'Quero publicar antes da data prevista',
  });
  await expect(dialogo.getByText(/A fase começa em/)).toBeVisible();
  await dialogo.getByRole('button', { name: 'Publicar' }).click();
  await expect(confirmacao).toBeFocused();
  await expect(
    dialogo.getByText('Confirme que quer publicar antes da data prevista.'),
  ).toBeVisible();
  expect(api.pedidos).toHaveLength(0);
  await page.keyboard.press('Space');
  await expect(confirmacao).toBeChecked();
  await dialogo.getByRole('button', { name: 'Publicar' }).click();
  await expect.poll(() => api.pedidos.length).toBe(1);
});

test('cancela a publicação antecipada com Escape e devolve o foco', async ({ page }) => {
  const api = await prepararPublicacao(page);
  const dialogo = page.getByRole('dialog', { name: 'Publicar o documento?', exact: true });
  const acionador = page.locator('button[form="pub-form"]');
  const gaveta = page.locator('dialog').filter({ has: acionador });
  await expect(dialogo).toBeVisible();
  await expect(dialogo.getByText(/A fase começa em/)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();
  await expect(gaveta).toBeVisible();
  await expect(acionador).toBeVisible();
  await expect(acionador).toBeFocused();
  expect(api.pedidos).toHaveLength(0);
});
