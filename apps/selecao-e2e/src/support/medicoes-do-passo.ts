import { expect, type Locator, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import type { AxeResults } from 'axe-core';

export async function semViolacaoNemTransbordo(page: Page): Promise<void> {
  const resultado = await runAxeWcagAA(page);
  expect(identificadoresDe(resultado)).toEqual([]);
  const medida = await medirTransbordo(page);
  expect(medida.documento).toBeLessThanOrEqual(1);
  expect(medida.scroller).toBeLessThanOrEqual(1);
}

/** Quanto a página e o conteúdo do passo rolam na horizontal, em px. */
export async function medirTransbordo(
  page: Page,
): Promise<{ documento: number; scroller: number }> {
  return page.evaluate(() => {
    const documento = document.documentElement;
    const scroller = document.querySelector('.wiz-content');
    return {
      documento: documento.scrollWidth - documento.clientWidth,
      scroller: scroller instanceof HTMLElement ? scroller.scrollWidth - scroller.clientWidth : 0,
    };
  });
}

/** Falhar por id diz qual regra caiu; a coleção crua não. */
export function identificadoresDe(resultado: AxeResults): string[] {
  return resultado.violations.map((violacao) => violacao.id);
}

type LinhasDaPalavra = { palavra: string; linhas: number };

/** Em quantas linhas da tela cada palavra das células aparece: mais de uma é palavra partida. */
export function medirPalavras(celulas: Locator): Promise<LinhasDaPalavra[]> {
  return celulas.evaluateAll(contarLinhasDasPalavras);
}

/** Roda dentro da página: não pode usar nada de fora dela. */
function contarLinhasDasPalavras(celulas: Element[]): LinhasDaPalavra[] {
  const textos = celulas
    .flatMap((celula) => [celula, ...celula.querySelectorAll('*')])
    .flatMap((elemento) => [...elemento.childNodes])
    .filter((no) => no.nodeType === Node.TEXT_NODE);
  return textos.flatMap((no) =>
    [...(no.textContent ?? '').matchAll(/[\p{L}\p{N}]+/gu)].map(({ 0: palavra, index }) => {
      const trecho = document.createRange();
      trecho.setStart(no, index);
      trecho.setEnd(no, index + palavra.length);
      return { palavra, linhas: trecho.getClientRects().length };
    }),
  );
}
