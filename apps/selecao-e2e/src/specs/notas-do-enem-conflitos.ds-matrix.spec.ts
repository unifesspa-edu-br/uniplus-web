import { problemaComPagina } from '../fixtures/problema-com-pagina';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { cenarioDeConflitos } from '../fixtures/cenario-de-conflitos-do-enem';
import { FERNANDA, HELENA, KEVIN, retornoComConflito } from '../fixtures/arquivo-do-inep-sintetico';
import {
  conflitoFechado,
  conflitoSemIdentificacao,
  conflitoSemNome,
} from '../fixtures/conflitos-do-inep';
import { CAPACIDADES_PADRAO, type Cenario } from '../fixtures/notas-do-enem';
import {
  abrirComEdicao,
  escolherLeiauteDeRetorno,
  identificadoresDe,
  transbordo,
} from '../support/medicoes-da-tela-de-notas';
import { instalarPreferencia, temaDoProject } from '../support/tema';
import { ampliarPara200PorCento } from '../support/ampliacao';

async function abrirOcorrencias(page: Page, cenario: Cenario = {}) {
  await abrirComEdicao(page, {
    ...cenarioDeConflitos(),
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
    .getByRole('button', { name: /^(Comparar e decidir o conflito|Ver comparação do conflito)/ })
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

async function medirElementos(formulario: Locator) {
  return formulario.evaluate((elemento) => {
    const secao = elemento.closest('section');
    if (!secao) throw new Error('Formulário sem seção de curso');
    const limites = secao.getBoundingClientRect();
    return [elemento, ...elemento.querySelectorAll('*')]
      .filter((item) => item.checkVisibility({ visibilityProperty: true }))
      .map((item) => ({
        nome: `${item.tagName.toLowerCase()}.${Array.from(item.classList).join('.')}`,
        esquerda: item.getBoundingClientRect().left - limites.left,
        direita: limites.right - item.getBoundingClientRect().right,
        largura: limites.width - item.getBoundingClientRect().width,
      }));
  });
}

function conferirMedida(valor: number, nome: string, elemento: string, descricao: string) {
  expect(valor, `${nome}: ${elemento} ${descricao}`).toBeGreaterThanOrEqual(-1);
}

async function conferirElementos(page: Page, nome: string) {
  const formulario = page.getByRole('region', { name: nome }).locator('.decisao__formulario');
  await expect(formulario).toBeVisible();
  const medidas = await medirElementos(formulario);
  for (const item of medidas) {
    conferirMedida(item.esquerda, nome, item.nome, 'passou da borda esquerda');
    conferirMedida(item.direita, nome, item.nome, 'passou da borda direita');
    conferirMedida(item.largura, nome, item.nome, 'é mais largo que a seção');
  }
}

async function conferirFormulario(page: Page, nome: string, texto: string) {
  const botao = page.getByRole('region', { name: nome }).getByRole('button', { name: texto });
  await expect(botao).toBeVisible();
  await conferirElementos(page, nome);
  const cabe = await botao.evaluate((elemento) => elemento.scrollWidth <= elemento.clientWidth + 1);
  expect(cabe, `${nome}: o texto do botão ${texto} está cortado`).toBe(true);
}

async function conferirFormularios(page: Page) {
  await conferirFormulario(page, '1ª opção — Medicina', 'Confirmar a linha 12');
  await conferirFormulario(page, '2ª opção — Enfermagem', 'Trocar a decisão para a linha 14');
  expect(await transbordo(page)).toBe(false);
}

test.describe('Conflitos do retorno do INEP — matriz DS @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
  });

  test('os formulários cabem nas seções dos cursos', async ({ page }) => {
    await abrirComparacao(page);
    await expect(page.locator('.decisao__formulario')).toHaveCount(2);
    await conferirFormularios(page);
  });

  test('os formulários cabem nas seções dos cursos com ampliação de 200%', async ({ page }) => {
    await abrirComparacao(page);
    await ampliarPara200PorCento(page);
    await expect(page.locator('.decisao__formulario')).toHaveCount(2);
    await conferirFormularios(page);
  });

  test('a comparação aberta não transborda e não viola WCAG 2.1 AA', async ({ page }) => {
    await abrirComparacao(page);
    await expect(page.locator('.decisao__formulario')).toHaveCount(2);
    await medir(page);
  });

  test('a recusa escolha repetida não transborda e não viola WCAG 2.1 AA', async ({ page }) => {
    await abrirComparacao(page, {
      decisao: problemaComPagina(422, 'escolha_repetida', 'Escolha repetida'),
    });
    await confirmar(page);
    await expect(
      page.getByText('Para trocar a decisão, escolha outra linha ou escreva outra justificativa.'),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Detalhes do erro' })).toHaveAttribute(
      'href',
      /\/uniplus\.selecao\.notas_do_enem\.escolha_repetida$/,
    );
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
    await expect(page.getByText('Sem permissão para ver o nome e o CPF')).toHaveCount(1);
    await medir(page);
  });

  test('o detalhe sem nome apresenta o CPF e não viola WCAG 2.1 AA', async ({ page }) => {
    await abrirComparacao(page, { conflitos: [conflitoSemNome()] });
    await expect(page.getByText('Nome não informado')).toBeVisible();
    await expect(page.getByText('***.999.999-**')).toBeVisible();
    await medir(page);
  });

  test('sem capacidade de resolver, a comparação não apresenta formulário', async ({ page }) => {
    await abrirOcorrencias(page, {
      capacidades: { ...CAPACIDADES_PADRAO, resolverConflitoDoInep: false },
    });
    const botao = page.getByRole('button', { name: /^Ver comparação do conflito/ });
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
