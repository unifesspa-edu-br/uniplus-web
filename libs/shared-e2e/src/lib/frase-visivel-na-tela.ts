import { expect, type Locator } from '@playwright/test';

function possuiFraseVisivel(elementos: Element[]): boolean {
  return elementos.some((elemento) => {
    const { innerWidth, innerHeight } = window;
    const caixa = elemento.getBoundingClientRect();
    const horizontal = Math.max(0, Math.min(innerWidth - 1, caixa.left + caixa.width / 2));
    const vertical = Math.max(0, Math.min(innerHeight - 1, caixa.top + caixa.height / 2));
    const centro = window.document.elementFromPoint(horizontal, vertical);
    return (
      elemento.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
      Math.min(caixa.width, caixa.height) > 1 &&
      Math.min(caixa.right, caixa.bottom, innerWidth - caixa.left, innerHeight - caixa.top) > 0 &&
      elemento.contains(centro)
    );
  });
}

export async function conferirFraseVisivelNaTela(dialogo: Locator, frase: string): Promise<void> {
  // toBeVisible considera visível um elemento de 1 × 1 px.
  await expect
    .poll(() => dialogo.getByText(frase).evaluateAll(possuiFraseVisivel), {
      message: `A frase "${frase}" deve estar visível na tela.`,
    })
    .toBe(true);
}
