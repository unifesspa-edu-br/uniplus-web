import type { FileChooser, Page } from '@playwright/test';

/**
 * O Playwright liga a interceptação da escolha de arquivo de forma assíncrona, só
 * depois de existir o ouvinte; registrá-lo antes da ação que abre a escolha evita
 * perder o evento.
 */
export function prepararSeletorDeArquivo(pagina: Page): Promise<FileChooser> {
  return new Promise((resolver) => {
    pagina.once('filechooser', resolver);
  });
}
