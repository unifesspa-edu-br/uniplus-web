import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { identificadoresDe, medirTransbordo } from '../support/medicoes-do-passo';
import {
  abrirCronograma,
  CODIGO,
  FASE,
  ID_RECUSA,
  MENSAGEM,
  ROTULO,
  TIPO,
} from '../support/recusa-da-referencia-temporal';

async function tabularAte(page: Page, destino: Locator): Promise<void> {
  for (let passo = 0; passo < 60; passo++) {
    await page.keyboard.press('Tab');
    if (await destino.evaluate((elemento) => elemento === document.activeElement)) return;
  }
  throw new Error('O Tab não alcançou o campo esperado.');
}

async function estiloDoFoco(campo: Locator): Promise<string[]> {
  return campo.evaluate((elemento) => {
    const estilo = getComputedStyle(elemento);
    return [estilo.outlineStyle, estilo.outlineWidth, estilo.outlineColor, estilo.boxShadow];
  });
}

async function capturar(page: Page, testInfo: TestInfo, nome: string): Promise<void> {
  const arquivo = `${testInfo.project.name}-${nome}.png`;
  const diretorio = process.env['CAPTURAS_DIR'];
  if (diretorio !== undefined) mkdirSync(diretorio, { recursive: true });
  const caminho = diretorio === undefined ? testInfo.outputPath(arquivo) : join(diretorio, arquivo);
  await page.screenshot({ path: caminho, fullPage: true });
}

async function conferirFoco(page: Page, testInfo: TestInfo): Promise<void> {
  const campo = page.locator(TIPO);
  await expect(page.getByLabel(ROTULO, { exact: true })).toHaveAttribute('id', TIPO.slice(1));
  await expect(campo).toHaveValue('FIM_FASE');
  const repouso = await estiloDoFoco(campo);
  await tabularAte(page, campo);
  await expect(campo).toBeFocused();
  const foco = await estiloDoFoco(campo);
  expect(foco).not.toEqual(repouso);
  expect((foco[0] !== 'none' && foco[1] !== '0px') || foco[3] !== 'none').toBe(true);
  await capturar(page, testInfo, 'foco');
}

async function mudarFormaPeloTeclado(page: Page): Promise<void> {
  await page.keyboard.press('ArrowUp');
  await expect(page.locator(TIPO)).toHaveValue('INICIO_FASE');
  await tabularAte(page, page.locator(FASE));
  await expect(page.getByLabel('Fase', { exact: true })).toBeFocused();
}

async function conferirRecusa(page: Page, testInfo: TestInfo): Promise<void> {
  const regiao = page.locator(`#${ID_RECUSA}`);
  await expect(regiao).toHaveAttribute('role', 'alert');
  await expect(regiao).toBeEmpty();
  await page.getByRole('button', { name: /Gravar e avançar/ }).click();
  await expect(regiao).toContainText(MENSAGEM);
  await expect(regiao).toContainText(CODIGO);
  await expect(page.locator(TIPO)).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator(TIPO)).toHaveAttribute(
    'aria-describedby',
    new RegExp(`\\b${ID_RECUSA}\\b`),
  );
  await regiao.locator('code').evaluate((elemento) => elemento.scrollIntoView({ block: 'center' }));
  await capturar(page, testInfo, 'recusa');
}

async function medirGeometriaDoCodigo(regiao: Locator) {
  return regiao.locator('code').evaluate((codigo) => {
    const alerta = codigo.closest('[role="alert"]');
    if (!alerta) throw new Error('Região da recusa não encontrada.');
    const retangulos = Array.from(codigo.getClientRects());
    return {
      linhas: retangulos.length,
      limite: alerta.getBoundingClientRect().right,
      inicio: alerta.getBoundingClientRect().left,
      esquerda: Math.min(...retangulos.map((retangulo) => retangulo.left)),
      direita: Math.max(...retangulos.map((retangulo) => retangulo.right)),
      larguraDocumento: document.documentElement.scrollWidth,
      larguraTela: window.innerWidth,
    };
  });
}

async function conferirGeometriaDoCodigo(regiao: Locator, testInfo: TestInfo): Promise<void> {
  const medida = await medirGeometriaDoCodigo(regiao);
  expect(medida.linhas).toBeGreaterThan(0);
  expect(medida.direita).toBeLessThanOrEqual(medida.limite + 1);
  expect(medida.esquerda).toBeGreaterThanOrEqual(medida.inicio - 1);
  expect(medida.larguraDocumento).toBeLessThanOrEqual(medida.larguraTela);
  if (testInfo.project.name.startsWith('ds-320-')) expect(medida.linhas).toBeGreaterThan(1);
}

async function conferirCopiaEDescricao(page: Page, regiao: Locator): Promise<void> {
  const copia = await page.evaluate((id) => {
    const codigo = document.querySelector(`#${id} code`);
    const selecao = window.getSelection();
    if (!codigo || !selecao) throw new Error('Código ou seleção não encontrado.');
    selecao.selectAllChildren(codigo);
    const texto = selecao.toString();
    selecao.removeAllRanges();
    return texto;
  }, ID_RECUSA);
  expect(copia).toBe(CODIGO);
  expect(await regiao.ariaSnapshot()).toContain(CODIGO);
}

async function conferirAcessibilidade(page: Page): Promise<void> {
  expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  const medida = await medirTransbordo(page);
  expect(medida.documento).toBeLessThanOrEqual(1);
  expect(medida.scroller).toBeLessThanOrEqual(1);
}

test.describe('Recusa do campo: código legível e teclado, matriz DS @ds', () => {
  test('permite usar o teclado e apresenta a recusa acessível', async ({ page }, testInfo) => {
    await abrirCronograma(page, testInfo);
    await conferirFoco(page, testInfo);
    await mudarFormaPeloTeclado(page);
    await conferirRecusa(page, testInfo);
    const regiao = page.locator(`#${ID_RECUSA}`);
    await expect(regiao.locator('code')).toHaveText(CODIGO);
    await conferirGeometriaDoCodigo(regiao, testInfo);
    await conferirCopiaEDescricao(page, regiao);
    await conferirAcessibilidade(page);
  });
});
