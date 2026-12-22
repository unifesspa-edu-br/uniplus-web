import { expect, test, type Locator } from '@playwright/test';
import { CALENDARIO_ID, prepararCalendarioSimulado } from '../support/calendario-simulado';

/** O meio da área que a prévia cobre do dia, a partir do canto do botão desse dia. */
async function pontoEmComum(previa: Locator, dia: Locator): Promise<{ x: number; y: number }> {
  await expect(previa).toBeVisible();
  const [cima, baixo] = [await previa.boundingBox(), await dia.boundingBox()];
  if (!cima || !baixo) throw new Error('prévia ou dia sem área na tela');
  const esquerda = Math.max(cima.x, baixo.x);
  const direita = Math.min(cima.x + cima.width, baixo.x + baixo.width);
  const topo = Math.max(cima.y, baixo.y);
  const base = Math.min(cima.y + cima.height, baixo.y + baixo.height);
  expect(direita).toBeGreaterThan(esquerda);
  expect(base).toBeGreaterThan(topo);
  return { x: (esquerda + direita) / 2 - baixo.x, y: (topo + base) / 2 - baixo.y };
}

test.describe('Calendário de dias úteis — prévia do dia depois de fechar o painel', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await prepararCalendarioSimulado(page, testInfo);
  });

  for (const tecla of ['Escape', 'Enter']) {
    test(`por teclado, fechar com ${tecla} não deixa a prévia e ela volta com o foco`, async ({
      page,
    }) => {
      await page.goto(`/calendario-dias-uteis/${CALENDARIO_ID}`);
      const botaoDia = page.getByRole('button', { name: /^15 de novembro de 2026/ });
      const previa = page.locator('.cfg-calendario-mensal__preview');
      const dialogo = page.getByRole('dialog', { name: '15 de novembro de 2026' });

      await botaoDia.focus();
      await expect(previa).toBeVisible();
      await page.keyboard.press('Enter');
      await expect(dialogo.getByRole('button', { name: 'Fechar' })).toBeFocused();
      await page.keyboard.press(tecla);

      await expect(dialogo).toBeHidden();
      await expect(botaoDia).toBeFocused();
      await expect(previa).toBeHidden();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      await expect(botaoDia).toBeFocused();
      await expect(previa).toBeVisible();
    });
  }

  test('depois de fechar, o clique onde a prévia ficava abre o dia que está ali', async ({
    page,
  }) => {
    await page.goto(`/calendario-dias-uteis/${CALENDARIO_ID}`);
    const botaoDia = page.getByRole('button', { name: /^15 de novembro de 2026/ });
    const diaDeCima = page.getByRole('button', { name: /^8 de novembro de 2026/ });
    const previa = page.locator('.cfg-calendario-mensal__preview');

    await botaoDia.hover();
    const pontoCoberto = await pontoEmComum(previa, diaDeCima);
    await botaoDia.click();
    await page.getByRole('dialog').getByRole('button', { name: 'Fechar' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();

    await diaDeCima.click({ position: pontoCoberto });
    const dialogoDeCima = page.getByRole('dialog', { name: '8 de novembro de 2026' });
    await expect(dialogoDeCima).toBeVisible();
    await dialogoDeCima.getByRole('button', { name: 'Fechar' }).click();
    await botaoDia.hover();
    await expect(previa).toBeVisible();
  });
});
