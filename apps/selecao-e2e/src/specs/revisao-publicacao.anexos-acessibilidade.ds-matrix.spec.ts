import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { FASE_DE_COLETA, PROCESSO_ID } from '../fixtures/processo-da-revisao';
import { mockarProcesso, prepararARevisao } from '../support/api-da-revisao';
import { EnvioDeAnexosMockado } from '../support/envio-de-anexos';
import { semViolacaoNemTransbordo } from '../support/medicoes-do-passo';
import { irAoPasso } from '../support/navega-passo';
import { prepararAnexos, recusarGravacaoDaLista } from '../support/ordem-dos-anexos';

const ARQUIVO = `${'cronograma_'.repeat(10)}final.pdf`;
const PALAVRA = 'documento_'.repeat(25);

async function abrirRevisao(page: Page, info: TestInfo): Promise<void> {
  await prepararARevisao(page, info.project.name);
  await mockarProcesso(page, { cronogramaFases: [FASE_DE_COLETA] });
  await new EnvioDeAnexosMockado().instalar(page);
  await page.goto(`/processo-seletivo/${PROCESSO_ID}`);
  await irAoPasso(page, 'Revisão e publicação', info);
}

/** Mede o texto desenhado, e não a caixa do elemento: o texto sem quebra passa da caixa. */
async function dentroDoCampo(elemento: Locator, campo: Locator): Promise<void> {
  const limite = await campo.boundingBox();
  if (!limite) throw new Error('Campo não encontrado');
  const fimDoTexto = await elemento.evaluate((no) => {
    const trecho = document.createRange();
    trecho.selectNodeContents(no);
    return Math.max(...[...trecho.getClientRects()].map((retangulo) => retangulo.right));
  });
  expect(fimDoTexto).toBeLessThanOrEqual(limite.x + limite.width + 1);
}

async function conferirNomeLongo(page: Page): Promise<void> {
  const campo = page.locator('.anexos-edital__campo');
  await dentroDoCampo(campo.locator('label'), campo);
  await dentroDoCampo(campo.locator('.field__hint'), campo);
  await semViolacaoNemTransbordo(page);
}

async function ampliarTexto(page: Page, percentual: number): Promise<void> {
  await page.evaluate((valor) => {
    document.documentElement.style.fontSize = `${valor}%`;
  }, percentual);
}

for (const { largura, texto } of [
  { largura: 320, texto: 100 },
  { largura: 375, texto: 100 },
  { largura: 768, texto: 100 },
  { largura: 640, texto: 200 },
]) {
  test(`nome longo cabe em ${largura} px com texto a ${texto}% @ds`, async ({ page }, info) => {
    await abrirRevisao(page, info);
    await expect(page.locator('#anexos-edital-arquivo')).toBeEnabled();
    await page.locator('#anexos-edital-arquivo').setInputFiles({
      name: ARQUIVO,
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4'),
    });
    await expect(page.getByLabel(`Nome do anexo ${ARQUIVO}`, { exact: true })).toBeVisible();
    await page.setViewportSize({ width: largura, height: 900 });
    await ampliarTexto(page, texto);
    await conferirNomeLongo(page);
  });
}

const RECUSA_COM_PALAVRA_LONGA = {
  type: 'about:blank',
  title: PALAVRA,
  status: 422,
  code: 'recusa',
  traceId: '',
  errors: [{ code: 'recusa', message: 'Confira os anexos.' }],
};

async function conferirAlerta(page: Page): Promise<void> {
  const alerta = page.locator('sel-anexos-do-edital ui-alert');
  await expect(alerta).toBeVisible();
  await expect(alerta).toContainText(PALAVRA);
  const envio = page.locator('sel-anexos-do-edital ui-file-upload');
  const caixaEnvio = await envio.boundingBox();
  const caixaAlerta = await alerta.boundingBox();
  if (!caixaAlerta || !caixaEnvio) throw new Error('Caixa não encontrada');
  expect(caixaAlerta.y).toBeGreaterThanOrEqual(caixaEnvio.y + caixaEnvio.height);
  const spans = alerta.locator('.alert__msg > span');
  expect(await spans.count()).toBeGreaterThan(1);
  const caixas = await spans.evaluateAll((itens) =>
    itens.map((item) => item.getBoundingClientRect().y),
  );
  expect(caixas.every((y, i) => i === 0 || y > caixas[i - 1])).toBe(true);
  await semViolacaoNemTransbordo(page);
}

for (const largura of [320, 3840]) {
  test(`aviso de gravação recusada em ${largura} px @ds`, async ({ page }, info) => {
    await prepararARevisao(page, info.project.name);
    await page.setViewportSize({ width: largura, height: 900 });
    await prepararAnexos(page);
    await expect(page.locator('sel-anexos-do-edital ui-alert')).toHaveCount(0);
    await recusarGravacaoDaLista(page, RECUSA_COM_PALAVRA_LONGA);
    await page.getByRole('button', { name: 'Descer o anexo cronograma.pdf' }).click();
    await conferirAlerta(page);
  });
}

test('anuncia a abertura do anexo enquanto aguarda o acesso @ds', async ({ page }, info) => {
  await prepararARevisao(page, info.project.name);
  await prepararAnexos(page);
  let liberar: () => void = () => undefined;
  const espera = new Promise<void>((resolve) => {
    liberar = resolve;
  });
  await page.route(/\/documentos-a-publicar\/[^/]+\/acesso$/, async (rota) => {
    if (rota.request().method() !== 'OPTIONS') await espera;
    await rota.fallback();
  });
  try {
    await page.getByRole('button', { name: /Conferir o anexo cronograma\.pdf/ }).click();
    await expect(
      page.getByRole('button', { name: /^Abrindo… o anexo cronograma\.pdf.*abre em nova aba/ }),
    ).toBeVisible();
    await semViolacaoNemTransbordo(page);
  } finally {
    liberar();
  }
});
