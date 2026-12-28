import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { ARQUIVOS_GERADOS, DOCUMENTO_PRONTO, abrirResultado } from '../support/api-do-resultado';
import { MOTIVO, RECUSA, comAssinadosSimulados, pdfAssinado } from '../support/envio-dos-assinados';
import { identificadoresDe, medirTransbordo } from '../support/medicoes-do-passo';

const [PRIMEIRO, SEGUNDO] = ARQUIVOS_GERADOS;
const campo = (page: Page, nome: string) =>
  page.getByLabel(`Arquivo assinado de ${nome}`, { exact: false });
const faltam = (page: Page) =>
  page.getByRole('region', { name: 'O que falta para os arquivos assinados' });

async function abrirComAssinados(page: Page, testInfo: TestInfo) {
  await abrirResultado(page, testInfo.project.name, DOCUMENTO_PRONTO);
  const assinados = await comAssinadosSimulados(page);
  await expect(faltam(page)).toBeVisible();
  return assinados;
}

async function conferirAcessibilidadeELargura(page: Page): Promise<void> {
  expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  expect((await medirTransbordo(page)).documento).toBeLessThanOrEqual(1);
}

async function chegarAoCampoPeloTeclado(page: Page): Promise<void> {
  for (let tentativa = 0; tentativa < 80; tentativa++) {
    if (await campo(page, PRIMEIRO).evaluate((elemento) => elemento === document.activeElement))
      return;
    await page.keyboard.press('Tab');
  }
  await expect(
    campo(page, PRIMEIRO),
    'Não foi possível chegar ao campo após 80 avanços pelo teclado.',
  ).toBeFocused();
}

test.describe('Arquivos assinados do resultado @ds', () => {
  test('envia uma parte e mostra o que ainda falta', async ({ page }, testInfo) => {
    const assinados = await abrirComAssinados(page, testInfo);
    await expect(faltam(page).getByRole('listitem')).toHaveText([PRIMEIRO, SEGUNDO]);
    await campo(page, PRIMEIRO).setInputFiles(pdfAssinado('parte-assinada.pdf'));
    await page.getByRole('button', { name: `Enviar assinado de ${PRIMEIRO}` }).click();
    const parte = page.locator('sel-assinado-da-parte').first();
    await expect(parte.getByText('Último envio: Confirmado')).toBeVisible({ timeout: 15_000 });
    await expect(faltam(page).getByRole('listitem')).toHaveText([SEGUNDO]);
    expect(assinados.enviados).toHaveLength(1);
    await conferirAcessibilidadeELargura(page);
    await page.reload();
    await expect(parte.getByText('Último envio: Confirmado')).toBeVisible();
  });

  test('mostra a recusa junto ao campo e devolve o foco pelo teclado', async ({
    page,
  }, testInfo) => {
    const assinados = await abrirComAssinados(page, testInfo);
    assinados.recusarEnvio.add(1);
    const escolha = page.waitForEvent('filechooser');
    await chegarAoCampoPeloTeclado(page);
    await expect(campo(page, PRIMEIRO)).toBeFocused();
    await page.keyboard.press('Enter');
    await (await escolha).setFiles(pdfAssinado('parte-assinada.pdf'));
    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('button', { name: `Enviar assinado de ${PRIMEIRO}` }),
    ).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(campo(page, PRIMEIRO)).toBeFocused();
    await expect(campo(page, PRIMEIRO)).toHaveAttribute('aria-invalid', 'true');
    await expect(campo(page, PRIMEIRO)).toHaveAttribute(
      'aria-describedby',
      'assinado-arquivo-1-recusa',
    );
    await expect(page.locator('#assinado-arquivo-1-recusa')).toContainText(RECUSA);
    await conferirAcessibilidadeELargura(page);
  });

  test('mostra o motivo textual quando a verificação recusa o arquivo', async ({
    page,
  }, testInfo) => {
    const assinados = await abrirComAssinados(page, testInfo);
    assinados.recusarVerificacao.add(1);
    await campo(page, PRIMEIRO).setInputFiles(pdfAssinado('parte-assinada.pdf'));
    await page.getByRole('button', { name: `Enviar assinado de ${PRIMEIRO}` }).click();
    const parte = page.locator('sel-assinado-da-parte').first();
    await expect(parte.getByText('Último envio: Recusado')).toBeVisible({ timeout: 15_000 });
    await expect(parte.getByText(MOTIVO)).toBeVisible();
    await expect(faltam(page).getByRole('listitem')).toHaveText([PRIMEIRO, SEGUNDO]);
    await conferirAcessibilidadeELargura(page);
  });
});
