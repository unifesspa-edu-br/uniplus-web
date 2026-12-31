import { expect, type Page } from '@playwright/test';
import { secaoDoComprovante } from './passos-da-inscricao';

export async function conferirDadosEmLinha(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 800 });
  const cartao = secaoDoComprovante(page, 'Candidato');
  const rotulos = cartao.locator('dt');
  await expect(rotulos).toHaveCount(4);
  const topos = await rotulos.evaluateAll((itens) =>
    itens.map((item) => item.getBoundingClientRect().top),
  );
  expect(new Set(topos).size).toBe(1);
}

export async function conferirLarguraDosCartoes(page: Page): Promise<void> {
  const corpo = page.locator('.documento__corpo');
  const largura = await corpo.evaluate((elemento) => elemento.getBoundingClientRect().width);
  // Só os cartões principais: os de dentro de outro cartão dividem a linha entre si.
  const cartoes = page.locator(
    '.documento__fragmento > ui-secao-de-documento:not(ui-secao-de-documento *)',
  );
  expect(await cartoes.count()).toBeGreaterThan(0);
  const larguras = await cartoes.evaluateAll((itens) =>
    itens.map((item) => item.getBoundingClientRect().width),
  );
  for (const medida of larguras) expect(Math.abs(medida - largura)).toBeLessThan(1);
}

export async function conferirTelaEstreita(page: Page): Promise<void> {
  await page.setViewportSize({ width: 320, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  // A casca rola por dentro: o que passa da largura num cartão não aparece na rolagem da página.
  const transbordam = await page
    .locator('.documento, .documento ui-secao-de-documento, .documento dl')
    .evaluateAll((itens) => itens.filter((item) => item.scrollWidth > item.clientWidth).length);
  expect(transbordam).toBe(0);
}

export async function conferirQuebraDasRespostas(page: Page): Promise<void> {
  const respostas = secaoDoComprovante(page, 'Respostas da inscrição');
  const semGrupos = respostas
    .locator('ui-secao-de-documento:has(> h3):not(:has(ui-secao-de-documento))')
    .first();
  await expect(semGrupos).toHaveCount(1);
  await page.emulateMedia({ media: 'print' });
  await expect(semGrupos).toHaveCSS('break-inside', 'auto');
  await page.emulateMedia({ media: 'screen' });
}
