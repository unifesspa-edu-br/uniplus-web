import { irAoUltimoPasso } from '../support/passos-da-inscricao';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test, type TestInfo } from '@playwright/test';
import { escolher } from '../support/preenchimento-da-inscricao';
import { abrirPendencias } from '../support/pendencias-da-inscricao';
import {
  abrirReservaSimulada,
  AJUDA_DOS_TIPOS,
  ROTULO_DOS_TIPOS,
  TIPOS,
} from '../support/reserva-de-vagas-simulada';

const pergunta = 'Você é pessoa com deficiência';

test.beforeEach(async ({ page }) => {
  await abrirReservaSimulada(page);
});

test('os tipos são caixas de marcação e não incluem deficiência múltipla', async ({ page }) => {
  await escolher(page, pergunta, 'Sim');
  for (const tipo of TIPOS)
    await expect(page.getByRole('checkbox', { name: tipo, exact: true })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Deficiência múltipla' })).toHaveCount(0);
});

test('quem não tem deficiência não vê a pergunta dos tipos', async ({ page }) => {
  await escolher(page, pergunta, 'Sim');
  await expect(page.getByRole('group', { name: ROTULO_DOS_TIPOS })).toBeVisible();
  await escolher(page, pergunta, 'Não');
  await expect(page.getByRole('group', { name: ROTULO_DOS_TIPOS })).toHaveCount(0);
});

test('o teclado alcança e marca cada caixa com seu nome acessível', async ({ page }) => {
  await escolher(page, pergunta, 'Sim');
  await expect(page.getByRole('group', { name: ROTULO_DOS_TIPOS })).toBeVisible();
  const sim = page.getByRole('radio', { name: 'Sim', exact: true });
  await sim.focus();
  await expect(sim).toBeFocused();
  for (const tipo of TIPOS) {
    const caixa = page.getByRole('checkbox', { name: tipo, exact: true });
    await page.keyboard.press('Tab');
    await expect(caixa).toBeFocused();
    await page.keyboard.press('Space');
    await expect(caixa).toBeChecked();
  }
});

test('sem tipo marcado a inscrição não pode ser enviada', async ({ page }) => {
  let envios = 0;
  await page.route(/\/inscricao\/envio$/, async (rota) => {
    envios++;
    await rota.abort();
  });
  await escolher(page, pergunta, 'Sim');
  const caixa = page.getByRole('checkbox', { name: TIPOS[0], exact: true });
  const opcao = page.getByText(TIPOS[0], { exact: true });
  const enviar = page.getByRole('button', { name: 'Enviar inscrição' });
  await opcao.click();
  await expect(caixa).toBeChecked();
  await expect(enviar).toHaveCount(0);
  await opcao.click();
  await expect(caixa).not.toBeChecked();
  await expect(
    page.getByRole('group', { name: /Quais são os seus tipos de deficiência.*obrigatório/ }),
  ).toBeVisible();
  await page.getByRole('button', { name: /Avançar para/ }).click();
  await expect(enviar).toHaveCount(0);
  expect(envios).toBe(0);
  await expect(caixa).toBeFocused();
  await abrirPendencias(page);
  await expect(page.locator('#inscricao-pendencias-lista')).toContainText(
    'Quais são os seus tipos de deficiência',
  );
  await opcao.click();
  await expect(caixa).toBeChecked();
  await irAoUltimoPasso(page);
  await expect(enviar).toBeEnabled();
});

function diretorioDasCapturas(info: TestInfo): string {
  return process.env['E2E_DIRETORIO_CAPTURAS'] ?? info.outputDir;
}

for (const largura of [375, 1440]) {
  test(`captura a reserva de vagas com ${largura} px`, async ({ page }, info) => {
    await page.setViewportSize({ width: largura, height: 900 });
    await escolher(page, pergunta, 'Sim');
    await expect(page.getByRole('group', { name: ROTULO_DOS_TIPOS })).toBeVisible();
    await expect(page.getByText(AJUDA_DOS_TIPOS)).toBeVisible();
    for (const tipo of TIPOS)
      await expect(page.getByRole('checkbox', { name: tipo })).toBeVisible();
    const diretorio = diretorioDasCapturas(info);
    await mkdir(diretorio, { recursive: true });
    const caminho = join(diretorio, `reserva-${largura}-${info.project.name}.png`);
    await page.screenshot({ path: caminho, fullPage: true });
    await info.attach(`reserva-${largura}`, { path: caminho, contentType: 'image/png' });
  });
}
