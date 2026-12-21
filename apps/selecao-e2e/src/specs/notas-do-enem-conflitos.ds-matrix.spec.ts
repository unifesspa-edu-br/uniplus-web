import { expect, test, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { FERNANDA, HELENA, KEVIN, retornoComConflito } from '../fixtures/arquivo-do-inep-sintetico';
import {
  conflitoFechado,
  conflitoPendente,
  conflitoSemIdentificacao,
} from '../fixtures/conflitos-do-inep';
import { CAPACIDADES_PADRAO, lote, problema, type Cenario } from '../fixtures/notas-do-enem';
import {
  abrirComEdicao,
  escolherLeiauteDeRetorno,
  identificadoresDe,
  transbordo,
} from '../support/medicoes-da-tela-de-notas';
import { instalarPreferencia, temaDoProject } from '../support/tema';

function loteComConflito() {
  const inscricaoId = conflitoPendente().candidato.inscricaoId;
  return lote({
    ocorrencias: [
      {
        tipo: { codigo: 'CONFLITO', rotulo: 'Conflito' },
        inscricaoId,
        numeroDeInscricao: 'INS-0004',
        numerosDasLinhas: [12, 14],
      },
    ],
  });
}

async function abrirOcorrencias(page: Page, cenario: Cenario = {}) {
  await abrirComEdicao(page, {
    conflitos: [conflitoPendente()],
    lotePorId: loteComConflito(),
    ...cenario,
  });
  await importarArquivo(page);
  await page.getByRole('button', { name: /^Ver ocorrências/ }).click();
  await page.getByRole('tab', { name: /^Conflitos/ }).click();
}

async function importarArquivo(page: Page) {
  await escolherLeiauteDeRetorno(page);
  await page.locator('input[type="file"]').setInputFiles({
    name: 'retorno.txt',
    mimeType: 'text/plain',
    buffer: retornoComConflito([FERNANDA, KEVIN, HELENA], HELENA),
  });
  await page.getByRole('button', { name: 'Importar notas' }).click();
  await expect(page.getByRole('heading', { name: 'Resultado da importação' })).toBeVisible();
}

async function abrirComparacao(page: Page, cenario: Cenario = {}) {
  await abrirOcorrencias(page, cenario);
  await page
    .getByRole('button', { name: /^(Comparar e decidir o conflito|Ver a comparação do conflito)/ })
    .click();
  await expect(
    page.getByRole('table', { name: 'Comparação das linhas do arquivo para esta pessoa' }),
  ).toBeVisible();
}

async function confirmar(page: Page) {
  const curso = page.getByRole('region', { name: /1ª opção — Medicina/ });
  await curso.getByLabel('Justificativa').fill('Justificativa para a escolha da linha.');
  await curso.getByRole('button', { name: /Confirmar a linha 12/ }).click();
}

async function medir(page: Page) {
  expect(await transbordo(page)).toBe(false);
  expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
}

test.describe('Conflitos do retorno do INEP — matriz DS @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
  });

  test('a comparação aberta não transborda e não viola WCAG 2.1 AA', async ({ page }) => {
    await abrirComparacao(page);
    await medir(page);
  });

  test('a recusa escolha repetida não transborda e não viola WCAG 2.1 AA', async ({ page }) => {
    await abrirComparacao(page, { decisao: problema(409, 'escolha_repetida', 'Escolha repetida') });
    await confirmar(page);
    await expect(
      page.getByText('Para trocar a decisão, escolha outra linha ou escreva outra justificativa.'),
    ).toBeVisible();
    await medir(page);
  });

  test('a decisão registrada não transborda e não viola WCAG 2.1 AA', async ({ page }) => {
    await abrirComparacao(page);
    await confirmar(page);
    await expect(
      page.getByRole('status').filter({ hasText: 'Decisão registrada: linha 12.' }),
    ).toBeVisible();
    await expect(page.getByText(/Decisão vigente: linha 12/)).toBeVisible();
    await medir(page);
  });

  test('o conflito fechado não apresenta justificativa e não viola WCAG 2.1 AA', async ({
    page,
  }) => {
    await abrirComparacao(page, { conflitos: [conflitoFechado()] });
    await expect(page.getByText(/O período da fase da banca está fechado/).first()).toBeVisible();
    await expect(page.getByLabel('Justificativa')).toHaveCount(0);
    await medir(page);
  });

  test('o detalhe sem permissão de identificar não viola WCAG 2.1 AA', async ({ page }) => {
    await abrirComparacao(page, { conflitos: [conflitoSemIdentificacao()] });
    await expect(page.getByText(/sem permissão para ver/).first()).toBeVisible();
    await medir(page);
  });

  test('sem capacidade de resolver, a comparação não apresenta formulário', async ({ page }) => {
    await abrirOcorrencias(page, {
      capacidades: { ...CAPACIDADES_PADRAO, resolverConflitoDoInep: false },
    });
    const botao = page.getByRole('button', { name: /^Ver a comparação do conflito/ });
    await expect(botao).toHaveText('Ver comparação');
    await botao.click();
    await expect(
      page.getByRole('table', { name: 'Comparação das linhas do arquivo para esta pessoa' }),
    ).toBeVisible();
    await expect(page.getByLabel('Justificativa')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Confirmar a/ })).toHaveCount(0);
  });

  test('o quadro é navegável e apresenta as diferenças em texto', async ({ page }) => {
    await abrirComparacao(page);
    const regiao = page.getByRole('region', { name: 'Comparação das linhas, com rolagem' });
    const tabela = regiao.getByRole('table');
    await regiao.focus();
    await expect(regiao).toBeFocused();
    await expect(tabela.locator('th[scope="col"]')).not.toHaveCount(0);
    await expect(tabela.locator('th[scope="row"]')).not.toHaveCount(0);
    await expect(
      tabela
        .getByRole('cell')
        .filter({ hasText: /difere|igual à linha/ })
        .first(),
    ).toBeVisible();
  });
});
