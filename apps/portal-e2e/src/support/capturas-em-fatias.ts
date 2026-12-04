import * as path from 'node:path';
import type { Page, TestInfo } from '@playwright/test';

async function esperarFontes(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await Promise.all([
      document.fonts.load('16px Inter'),
      document.fonts.load('16px "Atkinson Hyperlegible Next"'),
    ]);
    await document.fonts.ready;
  });
}

export async function capturarEmFatias(
  page: Page,
  info: TestInfo,
  termo: string,
  largura: number,
): Promise<void> {
  await esperarFontes(page);
  const dimensoes = await dimensoesDaRolagem(page);
  for (let topo = 0, indice = 1; topo < dimensoes.total; topo += dimensoes.altura, indice++) {
    await page.locator('.portal-scroll').evaluate((el, valor) => (el.scrollTop = valor), topo);
    const arquivo = `${termo}-${largura}-${String(indice).padStart(2, '0')}.png`;
    const pasta = process.env['CAPTURAS_DO_TEXTO_DIR'];
    await page.screenshot({ path: pasta ? path.join(pasta, arquivo) : info.outputPath(arquivo) });
  }
}

async function dimensoesDaRolagem(page: Page) {
  return page.locator('.portal-scroll').evaluate((el) => ({
    altura: el.clientHeight,
    total: el.scrollHeight,
  }));
}
