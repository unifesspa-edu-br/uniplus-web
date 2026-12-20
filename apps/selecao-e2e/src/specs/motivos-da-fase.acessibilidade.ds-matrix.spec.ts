import { expect, test, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import {
  abrirMotivos,
  DESCRICOES,
  novoServidorDosMotivos,
  pararAGravacao,
  type ServidorDosMotivos,
} from '../support/api-dos-motivos-da-fase';
import { identificadoresDe, medirTransbordo } from '../support/medicoes-do-passo';
import { textosCortados } from '../support/teclado-das-decisoes';

const secao = (page: Page) => page.locator('sel-motivos-da-fase').first();

async function conferirAcessibilidade(page: Page): Promise<void> {
  expect(identificadoresDe(await runAxeWcagAA(page, { include: 'sel-motivos-da-fase' }))).toEqual(
    [],
  );
}

test.describe('Motivos da fase: acessibilidade — matriz DS @ds', () => {
  let servidor: ServidorDosMotivos;
  test.beforeEach(async ({ page }, testInfo) => {
    servidor = novoServidorDosMotivos();
    await abrirMotivos(page, testInfo, servidor);
  });

  test('não tem violações em edição e durante a gravação', async ({ page }) => {
    await conferirAcessibilidade(page);
    pararAGravacao(servidor);
    const controle = page.getByRole('checkbox', { name: new RegExp(DESCRICOES[1]) }).first();
    await controle.focus();
    await page.keyboard.press('Space');
    await expect(controle).toHaveAttribute('aria-disabled', 'true');
    await conferirAcessibilidade(page);
    servidor.liberar();
    await expect(controle).not.toHaveAttribute('aria-disabled', 'true');
    await expect(controle).toBeChecked();
  });

  test('a 320 px não rola horizontalmente', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await secao(page).scrollIntoViewIfNeeded();
    const medida = await medirTransbordo(page);
    expect(medida.documento).toBeLessThanOrEqual(1);
    expect(medida.scroller).toBeLessThanOrEqual(1);
  });

  test('a 200% não rola horizontalmente nem corta legendas ou rótulos', async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 450 });
    await page.evaluate(() => {
      document.documentElement.style.zoom = '2';
    });
    await secao(page).scrollIntoViewIfNeeded();
    const medida = await medirTransbordo(page);
    expect(medida.documento).toBeLessThanOrEqual(1);
    expect(medida.scroller).toBeLessThanOrEqual(1);
    expect(await textosCortados(secao(page))).toEqual([]);
  });
});
