import { expect, type Locator, type Page } from '@playwright/test';
import { PDF_MINIMO, prepararSeletorDeArquivo } from '@uniplus/shared-e2e';
import { avancarComTabAte } from './formulario-da-convocacao-na-tela';

const PDF = { name: 'laudo.pdf', mimeType: 'application/pdf', buffer: PDF_MINIMO };

export const botaoDeEnviar = (page: Page, documento: string): Locator =>
  page.getByRole('button', { name: `Enviar ${documento}` });

const campoDoArquivo = (page: Page, documento: string): Locator =>
  page
    .locator('ui-file-upload')
    .filter({ has: botaoDeEnviar(page, documento) })
    .locator('input[type="file"]');

/**
 * Anota no campo se o clique chegou a ele. Separa a falha da tela, que não acionou o campo,
 * da falha do navegador de teste, que não entregou a escolha do arquivo.
 */
async function vigiarOClique(campo: Locator): Promise<void> {
  await campo.evaluate((elemento) =>
    elemento.addEventListener('click', () => elemento.setAttribute('data-clicado', 'sim')),
  );
}

/** Chega com Tab ao botão de enviar o documento, abre o seletor de arquivos e escolhe um PDF. */
export async function escolherArquivoPeloTeclado(page: Page, documento: string): Promise<void> {
  const seletor = prepararSeletorDeArquivo(page);
  await avancarComTabAte(page, botaoDeEnviar(page, documento));
  const campo = campoDoArquivo(page, documento);
  await vigiarOClique(campo);
  await page.keyboard.press('Enter');
  await expect(campo, 'o Enter deve acionar o campo de arquivo').toHaveAttribute(
    'data-clicado',
    'sim',
  );
  await (await seletor).setFiles(PDF);
}
