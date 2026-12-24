import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import {
  prepararMotivosComEscritaRecusada,
  RECUSA_DO_SERVIDOR,
} from '../support/avisos-no-painel-de-motivos';
import { servirLeitura } from '../support/escritas-retidas';

const JANELA_ESTREITA = { width: 320, height: 568 };
const ROTULO = 'Falta de envio dos documentos';
const AVISO = /não pode ser alterada depois da criação do motivo/;
const TIPOS = /\/api\/configuracao\/vocabularios\/tipos-de-decisao$/;

async function abrirMotivoDesfavoravel(page: Page, testInfo: TestInfo): Promise<Locator> {
  await prepararMotivosComEscritaRecusada(page, testInfo, RECUSA_DO_SERVIDOR);
  await servirLeitura(page, TIPOS, [
    { codigo: 'ANALISE_DOCUMENTAL', rotulo: 'Análise documental' },
  ]);
  await page.setViewportSize(JANELA_ESTREITA);
  await page.goto('/motivos-de-decisao');
  await page.locator('#cfg-motivos-tipo').selectOption('ANALISE_DOCUMENTAL');
  await page.locator('#cfg-motivos-de-decisao-novo').click();
  const painel = page.getByRole('dialog', { name: 'Formulário de motivo de decisão' });
  await painel.getByRole('combobox', { name: /^Sentido/ }).selectOption('DESFAVORAVEL');
  return painel;
}

test.describe('Motivo da falta de envio dos documentos', () => {
  test('a caixa é marcada pelo teclado, e o grupo dela é descrito pelo aviso', async ({
    page,
  }, testInfo) => {
    const painel = await abrirMotivoDesfavoravel(page, testInfo);
    const caixa = painel.getByRole('checkbox', { name: ROTULO });

    await expect(painel.getByTestId('motivo-subclassificacao-aviso')).toContainText('Apareceu');
    await painel.getByRole('combobox', { name: /^Sentido/ }).focus();
    await page.keyboard.press('Tab');
    await expect(caixa).toBeFocused();
    await page.keyboard.press('Space');

    await expect(caixa).toBeChecked();
    await expect(
      painel.getByRole('group', { name: /Subclassificação/ }),
    ).toHaveAccessibleDescription(AVISO);
  });

  test('em 320 px o formulário não rola na horizontal e o axe não acusa violação', async ({
    page,
  }, testInfo) => {
    const painel = await abrirMotivoDesfavoravel(page, testInfo);
    await painel.getByRole('checkbox', { name: ROTULO }).scrollIntoViewIfNeeded();

    expect(await painel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    const { violations } = await runAxeWcagAA(page);
    expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
  });
});
