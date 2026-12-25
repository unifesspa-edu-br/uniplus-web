import { expect, test, type Locator, type Page } from '@playwright/test';
import { assertReflowContract, elementosCobertos } from '@uniplus/shared-e2e';
import { elementosAlemDaJanela } from '../support/elementos-alem-da-janela';
import { abrirInscricaoParaRefluxo } from '../support/inscricao-para-refluxo';
import { abrirListaSimulada, PERGUNTA } from '../support/lista-de-espera-simulada';
import { areaQueRola } from '../support/topo-do-portal';

async function conferirBotoes(page: Page): Promise<void> {
  const vlibras = page.locator('[vw-access-button]');
  await expect(vlibras.locator('img').first()).toBeVisible();
  await conferirNaFaixa(page, vlibras);
  const distancia = await vlibras.evaluate((el) => {
    const faixa = el.closest('.portal-faixa-inferior');
    if (!faixa) throw new Error('Faixa não encontrada');
    return (
      el.getBoundingClientRect().left -
      faixa.getBoundingClientRect().left -
      parseFloat(getComputedStyle(faixa).paddingLeft)
    );
  });
  expect(Math.abs(distancia)).toBeLessThanOrEqual(1);
}

async function conferirNaFaixa(page: Page, controle: Locator): Promise<void> {
  const faixa = page.locator('footer.portal-faixa-inferior');
  await expect(faixa).toBeVisible();
  const caixa = await controle.boundingBox();
  const area = await faixa.boundingBox();
  expect(caixa).not.toBeNull();
  expect(area).not.toBeNull();
  if (!caixa || !area) throw new Error('Controle ou faixa sem posição');
  const tela = page.viewportSize();
  if (!tela) throw new Error('Tela sem dimensões');
  expect(caixa.width).toBeGreaterThanOrEqual(44);
  expect(caixa.height).toBeGreaterThanOrEqual(44);
  expect(caixa.x).toBeGreaterThanOrEqual(area.x);
  expect(caixa.x + caixa.width).toBeLessThanOrEqual(area.x + area.width);
  expect(caixa.y).toBeGreaterThanOrEqual(area.y);
  expect(caixa.y + caixa.height).toBeLessThanOrEqual(area.y + area.height);
  expect(area.y + area.height).toBe(tela.height);
}

async function conferirRolagem(page: Page): Promise<void> {
  const rolagem = areaQueRola(page);
  for (const percentual of [0, 25, 50, 75, 100]) {
    await rolagem.evaluate((el, valor) => {
      el.scrollTop = ((el.scrollHeight - el.clientHeight) * valor) / 100;
    }, percentual);
    expect(await elementosCobertos(page, '.portal-scroll'), `Rolagem ${percentual}%`).toEqual([]);
  }
  const topo = page.locator('.uni-back-to-top.is-visible');
  await expect(topo).toBeVisible();
  await conferirNaFaixa(page, topo);
}

async function conferirLargura(elemento: Locator, largura: number): Promise<void> {
  const caixa = await elemento.boundingBox();
  expect(caixa).not.toBeNull();
  expect(Math.abs((caixa?.width ?? 0) - largura)).toBeLessThanOrEqual(1);
}

async function conferirPagina(page: Page, largura: number): Promise<void> {
  const formulario = page.locator('.inscricao-formulario');
  await expect(formulario).toBeVisible();
  for (const seletor of ['.inscricao-formulario', '.formulario-candidato__secao', '.step-bar']) {
    await conferirLargura(page.locator(seletor), largura);
  }
  await assertReflowContract(page);
  expect(await elementosAlemDaJanela(page)).toEqual([]);
  await conferirBotoes(page);
  await conferirRolagem(page);
}

async function conferirPainelDoVlibras(page: Page): Promise<void> {
  await page.locator('[vw-access-button]').click();
  await expect(page.locator('[vw-plugin-wrapper].active')).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
    .toBeLessThanOrEqual(0);
}

for (const tela of [
  { width: 320, height: 720 },
  { width: 393, height: 852 },
]) {
  test(`formulário cabe em ${tela.width}px`, async ({ page }) => {
    await page.setViewportSize(tela);
    await abrirInscricaoParaRefluxo(page, false);
    await expect(page.getByRole('heading', { name: 'Dados iniciais', level: 3 })).toBeVisible();
    await conferirPagina(page, tela.width === 320 ? 288 : 361);
    for (let secao = 0; secao < 7; secao++)
      await page.getByRole('button', { name: /Avançar para/ }).click();
    await conferirLargura(
      page.locator('[data-campo="RESPOSTA_FINAL"]'),
      tela.width === 320 ? 288 : 361,
    );
    await conferirPainelDoVlibras(page);
  });

  test(`opções de curso cabem em ${tela.width}px`, async ({ page }) => {
    await page.setViewportSize(tela);
    await abrirListaSimulada(page);
    const grupo = page.getByRole('radiogroup', { name: PERGUNTA });
    await expect(grupo.getByRole('radio')).toHaveCount(2);
    await expect(grupo.getByRole('radio').first()).toBeVisible();
    await expect(grupo.getByRole('radio').last()).toBeVisible();
    await conferirLargura(grupo, tela.width === 320 ? 288 : 361);
    await conferirPagina(page, tela.width === 320 ? 288 : 361);
  });
}

test('painel do VLibras cabe acima da faixa em tela baixa', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 320 });
  await abrirInscricaoParaRefluxo(page, false);
  await conferirPainelDoVlibras(page);
  const painel = page.locator('[vw-plugin-wrapper].active');
  const caixa = await painel.boundingBox();
  const faixa = await page.locator('.portal-faixa-inferior').boundingBox();
  expect(caixa).not.toBeNull();
  expect(faixa).not.toBeNull();
  if (!caixa || !faixa) throw new Error('Painel ou faixa sem posição');
  expect(caixa.y).toBeGreaterThanOrEqual(0);
  expect(caixa.y + caixa.height).toBeLessThanOrEqual(faixa.y);
});
