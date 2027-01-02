import { expect, type Locator, type Page } from '@playwright/test';

import { ATO } from './api-da-publicacao-da-chamada';
import { tabularAte } from './cenario-das-regras-de-comprovacao';
import { arquivoPdf, conferirArquivosVerificados } from './envio-de-arquivos-na-tela';
import { conferirFocoVisivel } from './teclado-do-rascunho-acessivel';

/** O que a pessoa faz e vê ao publicar o resultado preliminar de uma chamada. */

export const publicarResultado = (page: Page) =>
  page.getByRole('button', { name: 'Publicar resultado' });
export const formulario = (page: Page) =>
  page.getByRole('dialog', { name: 'Formulário de publicação de documento' });
export const enviarFormulario = (page: Page) => page.locator('button[form="pub-form"]');
export const confirmacao = (page: Page) =>
  page.getByRole('dialog', { name: 'Publicar o resultado?' });
export const publicarNaConfirmacao = (page: Page) =>
  confirmacao(page).getByRole('button', { name: 'Publicar', exact: true });
/** O título que recebe o foco, e não o aviso passageiro de mesmo texto. */
const tituloDoResultado = (page: Page) => page.locator('#publicacao-resultado-titulo');

export async function acionarPeloTeclado(
  page: Page,
  alvo: Locator,
  tecla = 'Enter',
): Promise<void> {
  await tabularAte(page, alvo);
  await conferirFocoVisivel(page);
  await page.keyboard.press(tecla);
}

export async function preencherFormulario(page: Page): Promise<void> {
  await page.locator('#pub-principal').setInputFiles(arquivoPdf('resultado.pdf'));
  await conferirArquivosVerificados(page, 'Documento principal', 1);
  await acionarPeloTeclado(page, page.locator('#pub-politica'), 'Space');
}

/** O botão fica indisponível enquanto a confirmação relê a conferência. */
export async function confirmarNaJanela(page: Page): Promise<void> {
  await expect(publicarNaConfirmacao(page)).not.toHaveAttribute('aria-disabled', 'true');
  await acionarPeloTeclado(page, publicarNaConfirmacao(page));
}

export async function conferirAtoPublicado(page: Page): Promise<void> {
  const secao = page.locator('section[aria-labelledby="publicacao-resultado-titulo"]');
  await expect(tituloDoResultado(page)).toHaveText('Resultado publicado');
  await expect(tituloDoResultado(page)).toBeFocused();
  await expect(secao).toContainText(`${ATO.tipoNome} nº ${ATO.numero}`);
  await expect(secao).toContainText('15/01/2027');
  await expect(secao).toContainText('Recurso aceito a partir de');
  await expect(secao.getByRole('button', { name: /edital\.pdf/ })).toBeVisible();
  await expect(publicarResultado(page)).toHaveCount(0);
  await expect(page.locator('sel-lista-da-chamada input[type="file"]')).toHaveCount(0);
}
