import { expect, type Locator, type Page } from '@playwright/test';
import { assertReflowContract } from '@uniplus/shared-e2e';

function corteNoElemento(el: Element): string[] {
  const estilo = getComputedStyle(el);
  const cortaX =
    ['hidden', 'clip'].includes(estilo.overflowX) || estilo.textOverflow === 'ellipsis';
  const cortaY =
    ['hidden', 'clip'].includes(estilo.overflowY) || estilo.textOverflow === 'ellipsis';
  const semQuebra =
    estilo.whiteSpace === 'nowrap' && !['auto', 'scroll'].includes(estilo.overflowX);
  return [
    (cortaX || semQuebra) && el.scrollWidth > el.clientWidth + 1 && 'horizontal',
    cortaY && el.scrollHeight > el.clientHeight + 1 && 'vertical',
  ].filter((falha): falha is string => Boolean(falha));
}

function descricaoDoCorte(el: Element, eixo: string) {
  const caminho: string[] = [];
  for (let atual: Element | null = el; atual && caminho.length < 4; atual = atual.parentElement)
    caminho.push(`${atual.tagName.toLowerCase()}.${Array.from(atual.classList).join('.')}`);
  const texto = (el.textContent ?? '').trim().slice(0, 40);
  return {
    eixo,
    tag: el.tagName.toLowerCase(),
    classe: el.getAttribute('class') ?? '',
    texto: el.closest('tbody') || el.querySelector('tbody') ? '[dados protegidos]' : texto,
    clientSize: eixo === 'horizontal' ? el.clientWidth : el.clientHeight,
    scrollSize: eixo === 'horizontal' ? el.scrollWidth : el.scrollHeight,
    caminho,
  };
}

async function verificarElemento(alvo: Locator): Promise<void> {
  if (await alvo.evaluate((el) => !!el.closest('[aria-hidden="true"]') || el.matches('i.pi')))
    return;
  const cortes = await alvo.evaluate(corteNoElemento);
  const detalhes = await Promise.all(cortes.map((eixo) => alvo.evaluate(descricaoDoCorte, eixo)));
  expect(detalhes).toEqual([]);
}

function medidasDoCorte(el: Element) {
  const estilo = getComputedStyle(el);
  const borda = el.getBoundingClientRect();
  return [
    [estilo.overflowX, el.scrollWidth, el.clientWidth, borda.left, borda.right],
    [estilo.overflowY, el.scrollHeight, el.clientHeight, borda.top, borda.bottom],
  ];
}

async function eixosComCorte(pai: Locator, caixa: DOMRect): Promise<string[]> {
  const medidas = await pai.evaluate(medidasDoCorte);
  const limites = [
    [caixa.left, caixa.right],
    [caixa.top, caixa.bottom],
  ];
  return medidas.flatMap(([overflow, scroll, client, inicio, fim], i) =>
    ['hidden', 'clip'].includes(String(overflow)) &&
    Number(scroll) > Number(client) + 1 &&
    Math.max(Number(inicio) - limites[i][0], limites[i][1] - Number(fim)) > 1
      ? [i === 0 ? 'horizontal' : 'vertical']
      : [],
  );
}

async function verificarAncestrais(alvo: Locator): Promise<void> {
  const caixa = await alvo.evaluate((el) => el.getBoundingClientRect().toJSON() as DOMRect);
  const pais = alvo.locator(
    'xpath=ancestor-or-self::*[ancestor-or-self::sel-inscricoes-do-processo]',
  );
  const detalhes = [];
  for (const pai of await pais.all())
    for (const eixo of await eixosComCorte(pai, caixa))
      detalhes.push(await pai.evaluate(descricaoDoCorte, eixo));
  expect(detalhes).toEqual([]);
}

async function verificarElementosAncestrais(alvo: Locator): Promise<void> {
  const pais = alvo.locator('xpath=ancestor::*[ancestor-or-self::sel-inscricoes-do-processo]');
  for (const pai of await pais.all()) await verificarElemento(pai);
}

async function conferirCorte(alvos: Locator): Promise<void> {
  for (const alvo of await alvos.all()) {
    await expect(alvo).toBeVisible();
    await alvo.scrollIntoViewIfNeeded();
    await expect(alvo).toBeVisible();
    await verificarAncestrais(alvo);
    await verificarElemento(alvo);
    await verificarElementosAncestrais(alvo);
    for (const filho of await alvo.locator(':visible:not(.sr-only):not(.sr-only *)').all()) {
      await verificarElemento(filho);
      await verificarAncestrais(filho);
    }
  }
}

const ESPACAMENTO = `
    body, body *:not(svg):not(path) {
      line-height: 1.5 !important; letter-spacing: 0.12em !important;
      word-spacing: 0.16em !important;
    }
    p, li, dd, dt, blockquote { margin-bottom: 2em !important; }
  `;

async function conferirNavegacao(page: Page): Promise<void> {
  const menu = page.getByRole('button', { name: 'Abrir menu', exact: true });
  if (!(await menu.isVisible())) {
    await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible();
    return;
  }
  await menu.click();
  const dialogo = page.locator('dialog.uni-drawer[open]');
  await expect(dialogo).toBeVisible();
  await expect(dialogo.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialogo).toHaveCount(0);
}

export async function conferirEspacamento(page: Page): Promise<void> {
  await page.addStyleTag({ content: ESPACAMENTO });
  await expect(page.getByRole('banner')).toBeVisible();
  await expect(page.getByRole('main')).toBeVisible();
  await assertReflowContract(page);
  await conferirNavegacao(page);
  await conferirCorte(page.locator('sel-inscricoes-do-processo'));
}
