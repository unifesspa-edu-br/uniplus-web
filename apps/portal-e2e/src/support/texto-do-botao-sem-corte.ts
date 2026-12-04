import { expect, type Locator } from '@playwright/test';

type CaixaDoTexto = { left: number; right: number; top: number };
type LimiteHorizontal = { esquerda: number; direita: number };

function caixasDoTexto(elemento: Element): CaixaDoTexto[] {
  const arvore = document.createTreeWalker(elemento, NodeFilter.SHOW_TEXT);
  const caixas: CaixaDoTexto[] = [];
  while (arvore.nextNode()) {
    if (!arvore.currentNode.textContent?.trim()) continue;
    const intervalo = document.createRange();
    intervalo.selectNodeContents(arvore.currentNode);
    for (const { left, right, top } of intervalo.getClientRects())
      caixas.push({ left, right, top });
  }
  return caixas;
}

function limitesQueCortam(elemento: Element): LimiteHorizontal[] {
  const limites: LimiteHorizontal[] = [];
  for (let pai = elemento.parentElement; pai; pai = pai.parentElement) {
    if (!['hidden', 'clip'].includes(getComputedStyle(pai).overflowX)) continue;
    const esquerda = pai.getBoundingClientRect().left + pai.clientLeft;
    limites.push({ esquerda, direita: esquerda + pai.clientWidth });
  }
  return limites;
}

function medidasDoBotao(elemento: HTMLElement) {
  const caixa = elemento.getBoundingClientRect();
  return {
    larguraDoConteudo: elemento.scrollWidth - elemento.clientWidth,
    alturaDoConteudo: elemento.scrollHeight - elemento.clientHeight,
    direita: caixa.right,
    janela: window.innerWidth,
    altura: caixa.height,
    linha: Number.parseFloat(getComputedStyle(elemento).lineHeight),
  };
}

function textoDentroDe(caixas: CaixaDoTexto[], limite: LimiteHorizontal): boolean {
  return caixas.every((c) => c.left >= limite.esquerda - 1 && c.right <= limite.direita + 1);
}

export async function conferirTextoDoBotao(botao: Locator, largura: number): Promise<void> {
  const medidas = await botao.evaluate(medidasDoBotao);
  const caixas = await botao.evaluate(caixasDoTexto);
  for (const limite of await botao.evaluate(limitesQueCortam)) {
    expect(textoDentroDe(caixas, limite)).toBe(true);
  }
  expect(medidas.larguraDoConteudo).toBeLessThanOrEqual(1);
  expect(medidas.alturaDoConteudo).toBeLessThanOrEqual(1);
  expect(medidas.direita).toBeLessThanOrEqual(medidas.janela);
  if (largura !== 320) return;
  expect(medidas.altura).toBeGreaterThanOrEqual(1.5 * medidas.linha);
  expect(new Set(caixas.map((c) => c.top)).size).toBeGreaterThanOrEqual(2);
}
