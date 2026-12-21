import { expect, type Locator } from '@playwright/test';

function medirEstabilidade(caixa: Locator): () => Promise<number> {
  let anterior = '';
  let repeticoes = 0;
  return async () => {
    const atual = JSON.stringify(await caixa.boundingBox());
    repeticoes = atual === anterior ? repeticoes + 1 : 0;
    anterior = atual;
    return repeticoes;
  };
}

export async function conferirCaixaDaRecusa(caixa: Locator): Promise<void> {
  await expect(caixa).toBeFocused();
  await expect.poll(medirEstabilidade(caixa), { intervals: [100] }).toBeGreaterThanOrEqual(3);
  await expect(caixa).toBeFocused();
  const posicao = await caixa.evaluate(medirPosicao);
  expect(posicao.topo).toBeGreaterThanOrEqual(posicao.limite - 1);
  expect(posicao.topo).toBeLessThan(posicao.alturaDaTela);
  expect(posicao.base).toBeLessThanOrEqual(posicao.baseMaxima);
}

function medirPosicao(elemento: Element) {
  const retangulo = elemento.getBoundingClientRect();
  const barra = document.querySelector('.step-bar')?.getBoundingClientRect();
  const limite = barra && barra.height > 0 ? Math.max(0, barra.bottom) : 0;
  return {
    topo: retangulo.top,
    base: retangulo.bottom,
    limite,
    alturaDaTela: window.innerHeight,
    baseMaxima:
      retangulo.height <= window.innerHeight - limite
        ? window.innerHeight + 1
        : Number.POSITIVE_INFINITY,
  };
}
