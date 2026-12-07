import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { Page } from '@playwright/test';
import type { TemaDaMatriz } from './preferencia-de-acessibilidade';

const ALTURA_PARA_SEM_ROLAGEM = 3000;

type Area = { x: number; y: number; width: number; height: number };

async function areaDaNavegacao(page: Page): Promise<Area> {
  return page.getByRole('main').evaluate((principal) => {
    const base = principal.getBoundingClientRect();
    const navegacao = principal.querySelector('.anterior-e-seguinte')?.getBoundingClientRect();
    const painel = principal.querySelector('.inscricao-fechamento')?.getBoundingClientRect();
    if (!navegacao || !painel) throw new Error('Navegação ou fechamento ausente');
    const topo = navegacao.top - 32;
    return {
      x: base.left + window.scrollX,
      y: topo + window.scrollY,
      width: base.width,
      height: painel.bottom - topo + 16,
    };
  });
}

async function capturarNaLargura(page: Page, largura: number, destino: string): Promise<void> {
  await page.setViewportSize({ width: largura, height: ALTURA_PARA_SEM_ROLAGEM });
  await page.evaluate(() => new Promise((pronto) => requestAnimationFrame(() => pronto(true))));
  const area = await areaDaNavegacao(page);
  await mkdir(dirname(destino), { recursive: true });
  await page.screenshot({ path: destino, clip: area });
}

export async function capturarNavegacao(
  page: Page,
  secao: number,
  tema: TemaDaMatriz,
  enviada: boolean,
): Promise<void> {
  const saida = process.env['A11Y_SAIDA'];
  if (!saida) return;
  const estado = enviada ? 'enviada' : 'incompleta';
  const prefixo = join(saida, `secao-${secao}-${tema}-${estado}`);
  for (const largura of [320, 390, 1280, 1920]) {
    await capturarNaLargura(page, largura, `${prefixo}-${largura}px.png`);
  }
}
