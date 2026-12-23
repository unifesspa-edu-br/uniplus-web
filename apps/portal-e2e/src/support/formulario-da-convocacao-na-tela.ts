import { expect, type Locator, type Page } from '@playwright/test';
import { assertReflowContract, runAxeWcagAA } from '@uniplus/shared-e2e';
import { elementosAlemDaJanela } from './elementos-alem-da-janela';
import { TITULOS_DAS_SECOES } from './inscricao-para-refluxo';

export async function prepararAparelho(page: Page, relogio: string, largura = 320): Promise<void> {
  await page.setViewportSize({ width: largura, height: 720 });
  await page.clock.install({ time: new Date(relogio) });
}

/** O portal rola por dentro e esconde o excesso, que não aparece na largura do documento. */
export async function conferirAcessibilidadeELargura(page: Page): Promise<void> {
  await assertReflowContract(page);
  expect(await elementosAlemDaJanela(page)).toEqual([]);
  const resultado = await runAxeWcagAA(page, { exclude: ['vlibras-widget, [vw]'] });
  expect(resultado.violations).toEqual([]);
}

export const respostaFinal = (page: Page): Locator =>
  page.getByRole('textbox', { name: 'Resposta final' });

export async function irAUltimaSecao(page: Page): Promise<void> {
  for (const secao of TITULOS_DAS_SECOES.slice(1))
    await page.getByRole('button', { name: `Avançar para ${secao}` }).click();
}

export async function responderNaUltimaSecao(page: Page, resposta: string): Promise<void> {
  await irAUltimaSecao(page);
  await respostaFinal(page).fill(resposta);
}

export async function avancarComTabAte(page: Page, alvo: Locator): Promise<void> {
  await expect(async () => {
    await page.keyboard.press('Tab');
    await expect(alvo).toBeFocused({ timeout: 100 });
  }).toPass({ intervals: [0], timeout: 20_000 });
}

export async function irASecaoSeguintePeloTeclado(page: Page, seguinte: string): Promise<void> {
  await avancarComTabAte(page, page.getByRole('button', { name: `Avançar para ${seguinte}` }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 3, name: seguinte })).toBeFocused();
}
