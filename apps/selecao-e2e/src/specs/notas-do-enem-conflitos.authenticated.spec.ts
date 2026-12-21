import { expect, test, type Locator, type Page } from '@playwright/test';
import { FERNANDA, HELENA, KEVIN, retornoComConflito } from '../fixtures/arquivo-do-inep-sintetico';
import { conflitoFechado, conflitoPendente } from '../fixtures/conflitos-do-inep';
import { CAPACIDADES_PADRAO, lote, problema, type Cenario } from '../fixtures/notas-do-enem';
import {
  abrirComEdicao,
  escolherLeiauteDeRetorno,
  transbordo,
} from '../support/medicoes-da-tela-de-notas';

/** Tela de notas do ENEM do processo (UNI-REQ-0174), com a API simulada e o
 * Keycloak do ambiente local preparado. Os arquivos são gerados das personas fictícias do portal. */

function loteComConflito() {
  return lote({
    ocorrencias: [
      {
        tipo: { codigo: 'CONFLITO', rotulo: 'Conflito' },
        inscricaoId: conflitoPendente().candidato.inscricaoId,
        numeroDeInscricao: 'INS-0004',
        numerosDasLinhas: [12, 14],
      },
    ],
  });
}

async function abrirAba(page: Page, cenario: Cenario = {}) {
  await abrirComEdicao(page, {
    conflitos: [conflitoPendente()],
    lotePorId: loteComConflito(),
    ...cenario,
  });
  await importar(page);
  await page.getByRole('button', { name: /^Ver ocorrências/ }).click();
  await page.getByRole('tab', { name: /^Conflitos/ }).click();
}

async function importar(page: Page) {
  await escolherLeiauteDeRetorno(page);
  await page.locator('input[type="file"]').setInputFiles({
    name: 'retorno.txt',
    mimeType: 'text/plain',
    buffer: retornoComConflito([FERNANDA, KEVIN, HELENA], HELENA),
  });
  await page.getByRole('button', { name: 'Importar notas' }).click();
  await expect(page.getByRole('heading', { name: 'Resultado da importação' })).toBeVisible();
}

function botaoDaLinha(page: Page): Locator {
  return page.getByRole('button', {
    name: /^(Comparar e decidir o conflito|Ver a comparação do conflito)/,
  });
}

function curso(page: Page): Locator {
  return page.getByRole('region', { name: /1ª opção — Medicina/ });
}

async function abrirDetalhe(page: Page, cenario: Cenario = {}) {
  await abrirAba(page, cenario);
  await botaoDaLinha(page).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: /^Conflito da inscrição/ })).toBeFocused();
}

async function enviar(page: Page, justificativa: string) {
  await curso(page).getByLabel('Justificativa').fill(justificativa);
  await curso(page)
    .getByRole('button', { name: /Confirmar a linha/ })
    .focus();
  await page.keyboard.press('Enter');
}

async function percorrerPrimeiroCurso(page: Page) {
  const radios = curso(page).getByRole('radio');
  await expect(radios.first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(radios.nth(1)).toBeFocused();
  await expect(radios.nth(1)).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(curso(page).getByLabel('Justificativa')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(curso(page).getByRole('button', { name: /Confirmar a linha/ })).toBeFocused();
  await page.keyboard.press('Tab');
}

async function percorrerSegundoCurso(page: Page) {
  const outro = page.getByRole('region', { name: /2ª opção — Enfermagem/ });
  await expect(outro.locator('input[type="radio"]:checked')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(outro.getByLabel('Justificativa')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(outro.getByRole('button', { name: /Trocar a decisão/ })).toBeFocused();
  await page.keyboard.press('Tab');
  expect(
    await page
      .locator('sel-conflito-do-retorno')
      .evaluate((el) => el.contains(document.activeElement)),
  ).toBe(false);
}

async function validarVazia(page: Page) {
  await enviar(page, '');
  await expect(
    curso(page).getByText('Escreva a justificativa, com até 500 caracteres.'),
  ).toBeVisible();
  await expect(curso(page).getByLabel('Justificativa')).toBeFocused();
}

async function validarLonga(page: Page) {
  await enviar(page, 'a'.repeat(501));
  await expect(
    curso(page).getByText('Escreva a justificativa, com até 500 caracteres.'),
  ).toBeVisible();
  await expect(curso(page).getByLabel('Justificativa')).toBeFocused();
}

async function conferirArmazenamento(page: Page, texto: string) {
  expect(page.url()).not.toContain(texto);
  expect(decodeURIComponent(page.url())).not.toContain(texto);
  const armazenamento = await page.evaluate(() =>
    JSON.stringify({ local: { ...localStorage }, sessao: { ...sessionStorage } }),
  );
  expect(armazenamento).not.toContain(texto);
}

async function avisoPrecedeBotao(botao: Locator) {
  return botao.evaluate((el) => {
    const aviso = document.getElementById(el.getAttribute('aria-describedby') ?? '');
    return Boolean(aviso && aviso.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
}

test.describe('Conflitos do retorno do INEP por teclado', () => {
  test('Tab chega à comparação e Enter abre o detalhe com foco no título', async ({ page }) => {
    await abrirAba(page);
    await page.getByRole('region', { name: 'Conflitos, com rolagem' }).focus();
    await page.keyboard.press('Tab');
    await expect(botaoDaLinha(page)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: /^Conflito da inscrição/ })).toBeFocused();
  });

  test('o quadro e os formulários seguem a ordem de foco sem armadilha', async ({ page }) => {
    await abrirDetalhe(page);
    const quadro = page.getByRole('region', { name: 'Comparação das linhas, com rolagem' });
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Fechar a comparação' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(quadro).toBeFocused();
    await page.keyboard.press('Tab');
    await percorrerPrimeiroCurso(page);
    await percorrerSegundoCurso(page);
  });

  test('valida justificativa vazia e os limites de 500 e 501 caracteres', async ({ page }) => {
    await abrirDetalhe(page);
    await validarVazia(page);
    let posts = 0;
    page.on('request', (req) => {
      if (req.method() === 'POST' && req.url().includes('/decisoes')) posts++;
    });
    await validarLonga(page);
    expect(posts).toBe(0);
    await enviar(page, 'a'.repeat(500));
    await expect(curso(page).getByRole('status')).toHaveText('Decisão registrada: linha 12.');
    expect(posts).toBe(1);
  });

  test('o botão referencia o aviso anterior no DOM', async ({ page }) => {
    await abrirDetalhe(page);
    const botao = curso(page).getByRole('button', { name: /Confirmar a linha/ });
    const aviso = curso(page).getByText(
      'A linha escolhida passa a valer para o cálculo da nota desta pessoa neste curso. O arquivo do INEP não é alterado.',
    );
    await expect(botao).toHaveAttribute(
      'aria-describedby',
      (await aviso.getAttribute('id')) as string,
    );
    expect(await avisoPrecedeBotao(botao)).toBe(true);
  });

  test('registra a linha e a justificativa aparada sem persistir o texto no navegador', async ({
    page,
  }) => {
    await abrirDetalhe(page);
    const pedido = page.waitForRequest(
      (req) => req.method() === 'POST' && req.url().includes('/decisoes'),
    );
    const texto = 'Justificativa particular da decisão';
    await enviar(page, `  ${texto}  `);
    expect((await pedido).postDataJSON()).toMatchObject({
      numeroDaLinha: 12,
      justificativa: texto,
    });
    await expect(curso(page).getByRole('status')).toHaveText('Decisão registrada: linha 12.');
    await expect(curso(page).getByText(/Decisão vigente: linha 12/)).toBeFocused();
    await conferirArmazenamento(page, texto);
  });

  test('recusa escolha repetida com detalhes e foco no alerta', async ({ page }) => {
    await abrirDetalhe(page, { decisao: problema(409, 'escolha_repetida', 'Escolha repetida') });
    await enviar(page, 'Justificativa da decisão.');
    const alerta = curso(page).getByRole('alert');
    await expect(alerta).toContainText(
      'Para trocar a decisão, escolha outra linha ou escreva outra justificativa.',
    );
    await expect(alerta.getByRole('link', { name: 'Detalhes do erro' })).toBeVisible();
    await expect(alerta).toBeFocused();
  });

  test('fechar a comparação devolve o foco ao botão da linha', async ({ page }) => {
    await abrirDetalhe(page);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Fechar a comparação' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(botaoDaLinha(page)).toBeFocused();
  });

  test('com texto a 200% o detalhe não transborda e o botão permanece visível', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 640, height: 720 });
    await abrirDetalhe(page);
    await page.addStyleTag({ content: 'html { font-size: 200%; }' });
    expect(await transbordo(page)).toBe(false);
    const botao = curso(page).getByRole('button', { name: /Confirmar a linha/ });
    await botao.scrollIntoViewIfNeeded();
    await expect(botao).toBeInViewport();
    await expect(botao).toBeVisible();
  });

  test('sem capacidade a comparação não oferece formulário', async ({ page }) => {
    await abrirAba(page, { capacidades: { ...CAPACIDADES_PADRAO, resolverConflitoDoInep: false } });
    await expect(botaoDaLinha(page)).toHaveText('Ver comparação');
    await botaoDaLinha(page).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: /^Conflito da inscrição/ })).toBeFocused();
    await expect(page.getByLabel('Justificativa')).toHaveCount(0);
    await expect(page.getByRole('radio')).toHaveCount(0);
  });

  test('período fechado apresenta somente a decisão para leitura', async ({ page }) => {
    await abrirDetalhe(page, { conflitos: [conflitoFechado()] });
    await expect(page.getByText(/O período da fase da banca está fechado/).first()).toBeVisible();
    await expect(page.getByLabel('Justificativa')).toHaveCount(0);
    await expect(page.getByRole('radio')).toHaveCount(0);
  });
});
