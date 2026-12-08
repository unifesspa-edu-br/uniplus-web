import type { Page } from '@playwright/test';

export function arquivoComTexto(texto: string) {
  return { name: 'documento.json', mimeType: 'application/json', buffer: Buffer.from(texto) };
}

export async function escolherArquivoDaImportacao(page: Page, texto: string): Promise<void> {
  await page
    .locator('sel-importacao-de-documento input[type=file]')
    .setInputFiles(arquivoComTexto(texto));
}
