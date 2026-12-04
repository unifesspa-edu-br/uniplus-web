import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import type { TemaDaMatriz } from './preferencia-de-acessibilidade';

type Caixa = { x: number; y: number; right: number; bottom: number };

async function caixasDosBotoes(botoes: Locator): Promise<Caixa[]> {
  return botoes.evaluateAll((elementos) =>
    elementos.map((elemento) => {
      const caixa = elemento.getBoundingClientRect();
      return {
        x: caixa.left + scrollX,
        y: caixa.top + scrollY,
        right: caixa.right + scrollX,
        bottom: caixa.bottom + scrollY,
      };
    }),
  );
}

function areaDosBotoes(caixas: Caixa[], largura: number) {
  if (!caixas.length) throw new Error('Botões não encontrados');
  const x = Math.max(0, Math.min(...caixas.map((caixa) => caixa.x)) - 8);
  const y = Math.max(0, Math.min(...caixas.map((caixa) => caixa.y)) - 8);
  const direita = Math.min(largura, Math.max(...caixas.map((caixa) => caixa.right)) + 8);
  const base = Math.max(...caixas.map((caixa) => caixa.bottom)) + 8;
  return { x, y, width: direita - x, height: base - y };
}

export async function capturarBotoes(
  page: Page,
  botoes: Locator,
  nome: string,
  tema: TemaDaMatriz,
): Promise<void> {
  const saida = process.env['A11Y_SAIDA'];
  const largura = page.viewportSize()?.width;
  if (!saida || !largura) return;
  await page.setViewportSize({ width: largura, height: 3000 });
  const clip = areaDosBotoes(await caixasDosBotoes(botoes), largura);
  await mkdir(saida, { recursive: true });
  await page.screenshot({ path: join(saida, `${nome}-${tema}-${largura}px.png`), clip });
  await page.setViewportSize({ width: largura, height: 720 });
}
