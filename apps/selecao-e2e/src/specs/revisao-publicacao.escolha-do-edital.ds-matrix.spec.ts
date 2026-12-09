import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { DOCUMENTO_CONFIRMADO_DO_EDITAL, PROCESSO_ID } from '../fixtures/processo-da-revisao';
import { CORS_HEADERS, mockarProcesso, prepararARevisao } from '../support/api-da-revisao';
import { identificadoresDe, semViolacaoNemTransbordo } from '../support/medicoes-do-passo';
import { irAoPasso } from '../support/navega-passo';
import { responder } from '../support/responder';

const ROTA_DO_ACESSO = /\/documentos-a-publicar\/[^/]+\/acesso$/;

function botaoDeAbrirDoPrimeiro(page: Page): Locator {
  return page.locator('.ps-doc-escolha li').first().getByRole('button').nth(1);
}

async function verificarNomes(page: Page): Promise<void> {
  const opcoes = page.locator('.ps-doc-escolha li');
  await expect(opcoes).toHaveCount(2);
  const resumos = await opcoes.locator('.ps-doc-escolha__meta').allTextContents();
  expect(resumos[0]).not.toBe(resumos[1]);
  for (let indice = 0; indice < 2; indice++) {
    const botoes = opcoes.nth(indice).getByRole('button');
    await expect(botoes.nth(0)).toHaveAccessibleName(
      `Usar este documento ${resumos[indice].trim()}`,
    );
    await expect(botoes.nth(1)).toHaveAccessibleName(`Abrir o documento ${resumos[indice].trim()}`);
  }
}

async function verificarPagina(page: Page): Promise<void> {
  await verificarNomes(page);
  await semViolacaoNemTransbordo(page);
}

async function instalarDocumentos(page: Page): Promise<void> {
  const outro = {
    ...DOCUMENTO_CONFIRMADO_DO_EDITAL,
    id: '01960000-0000-7000-0000-0000000005de',
    hashSha256: 'b'.repeat(64),
    confirmadoEm: '2026-08-20T12:12:00Z',
  };
  await responder(
    page,
    /\/documentos-a-publicar(\?.*)?$/,
    [DOCUMENTO_CONFIRMADO_DO_EDITAL, outro],
    CORS_HEADERS,
  );
}

async function segurarAcesso(page: Page): Promise<() => void> {
  let liberar: () => void = () => undefined;
  const espera = new Promise<void>((resolve) => {
    liberar = resolve;
  });
  await responder(
    page,
    ROTA_DO_ACESSO,
    {
      url: 'https://example.test/edital.pdf',
      expiraEm: '2099-01-01T00:00:00Z',
    },
    CORS_HEADERS,
  );
  await page.route(ROTA_DO_ACESSO, async (route) => {
    if (route.request().method() !== 'OPTIONS') await espera;
    await route.fallback();
  });
  return liberar;
}

async function verificarAbertura(page: Page): Promise<void> {
  const liberar = await segurarAcesso(page);
  try {
    const opcao = page.locator('.ps-doc-escolha li').first();
    const resumo = (await opcao.locator('.ps-doc-escolha__meta').innerText()).trim();
    const botao = botaoDeAbrirDoPrimeiro(page);
    await botao.click();
    await expect(botao).toHaveText('Abrindo…');
    await expect(botao).toHaveAccessibleName(`Abrindo… o documento ${resumo}`);
    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  } finally {
    liberar();
  }
}

async function abrirEscolha(page: Page, testInfo: TestInfo): Promise<void> {
  await prepararARevisao(page, testInfo.project.name);
  await mockarProcesso(page);
  await instalarDocumentos(page);
  await page.goto(`/processo-seletivo/${PROCESSO_ID}`);
  await irAoPasso(page, 'Revisão e publicação', testInfo);
}

async function verificarEscolha(page: Page): Promise<void> {
  await verificarPagina(page);
  await verificarAbertura(page);
}

test('nomes da escolha do edital na largura do projeto @ds', async ({ page }, testInfo) => {
  await abrirEscolha(page, testInfo);
  await verificarEscolha(page);
  await expect(botaoDeAbrirDoPrimeiro(page)).toHaveText('Abrir');
});

test('nomes da escolha do edital em 3840 px @ds', async ({ page }, testInfo) => {
  await abrirEscolha(page, testInfo);
  await page.setViewportSize({ width: 3840, height: 2160 });
  await verificarEscolha(page);
  await expect(botaoDeAbrirDoPrimeiro(page)).toHaveText('Abrir');
});
