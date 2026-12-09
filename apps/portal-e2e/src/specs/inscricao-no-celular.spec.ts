import { expect, test, type Locator, type Page } from '@playwright/test';
import { assertReflowContract, elementosCobertos } from '@uniplus/shared-e2e';
import { elementosAlemDaJanela } from '../support/elementos-alem-da-janela';
import { abrirInscricaoParaRefluxo } from '../support/inscricao-para-refluxo';
import { abrirListaSimulada, PERGUNTA } from '../support/lista-de-espera-simulada';

async function conferirBotoes(page: Page): Promise<void> {
  const vlibras = page.locator('[vw-access-button]');
  await expect(vlibras.locator('img').first()).toBeVisible();
  const caixa = await vlibras.boundingBox();
  expect(caixa?.width).toBeGreaterThanOrEqual(40);
  expect(caixa?.height).toBeGreaterThanOrEqual(40);
  const largura = page.viewportSize()?.width ?? 0;
  expect(Math.abs(largura - ((caixa?.x ?? 0) + (caixa?.width ?? 0)) - 4)).toBeLessThanOrEqual(1);
  expect(caixa?.x).toBeGreaterThanOrEqual(largura - 48);
}

async function conferirRolagem(page: Page): Promise<void> {
  const rolagem = page.locator('.portal-scroll');
  for (const percentual of [0, 25, 50, 75, 100]) {
    await rolagem.evaluate((el, valor) => {
      el.scrollTop = ((el.scrollHeight - el.clientHeight) * valor) / 100;
    }, percentual);
    expect(await elementosCobertos(page, '.portal-scroll'), `Rolagem ${percentual}%`).toEqual([]);
  }
  const topo = page.locator('.uni-back-to-top.is-visible');
  await expect(topo).toBeVisible();
  const caixa = await topo.boundingBox();
  expect(caixa?.width).toBeGreaterThanOrEqual(40);
  expect(caixa?.height).toBeGreaterThanOrEqual(40);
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

for (const janela of [
  { width: 320, height: 720 },
  { width: 393, height: 852 },
]) {
  test(`formulário cabe em ${janela.width}px`, async ({ page }) => {
    await page.setViewportSize(janela);
    await abrirInscricaoParaRefluxo(page, false);
    await expect(page.getByRole('heading', { name: 'Dados iniciais', level: 3 })).toBeVisible();
    await conferirPagina(page, janela.width === 320 ? 256 : 329);
    for (let secao = 0; secao < 7; secao++)
      await page.getByRole('button', { name: /Avançar para/ }).click();
    await conferirLargura(
      page.locator('[data-campo="RESPOSTA_FINAL"]'),
      janela.width === 320 ? 256 : 329,
    );
    await conferirPainelDoVlibras(page);
  });

  test(`opções de curso cabem em ${janela.width}px`, async ({ page }) => {
    await page.setViewportSize(janela);
    await abrirListaSimulada(page);
    const grupo = page.getByRole('radiogroup', { name: PERGUNTA });
    await expect(grupo.getByRole('radio')).toHaveCount(2);
    await expect(grupo.getByRole('radio').first()).toBeVisible();
    await expect(grupo.getByRole('radio').last()).toBeVisible();
    await conferirLargura(grupo, janela.width === 320 ? 256 : 329);
    await conferirPagina(page, janela.width === 320 ? 256 : 329);
  });
}
