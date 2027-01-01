import type { Locator } from '@playwright/test';

async function filhosForaDaLargura(corpo: Locator): Promise<string[]> {
  return corpo.locator('*:not(.sr-only):not(.sr-only *)').evaluateAll((elementos) => {
    const limites = elementos[0]?.closest('.uni-dialog__body')?.getBoundingClientRect();
    return elementos
      .filter((filho) => {
        const area = filho.getBoundingClientRect();
        const visivel = getComputedStyle(filho).visibility === 'visible';
        const cortado = limites && (area.left < limites.left - 1 || area.right > limites.right + 1);
        return visivel && filho.getClientRects().length > 0 && cortado;
      })
      .map((filho) => `${filho.tagName.toLowerCase()}#${filho.id}`);
  });
}

export async function elementosForaDaLargura(dialogo: Locator): Promise<string[]> {
  const corpo = dialogo.locator('.uni-dialog__body');
  const corpoLargo = await corpo.evaluate(
    (elemento) => elemento.scrollWidth > elemento.clientWidth,
  );
  const filhos = await filhosForaDaLargura(corpo);
  return [...(corpoLargo ? ['.uni-dialog__body'] : []), ...filhos];
}
