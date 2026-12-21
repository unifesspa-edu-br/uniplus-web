import { expect, test, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import { FERNANDA, HELENA } from '../fixtures/arquivo-do-inep-sintetico';
import {
  inscricoesSemLinha,
  inscricoesSemLinhaComIdentificacaoVariada,
} from '../fixtures/inscricoes-sem-linha-do-enem';
import {
  CAPACIDADES_PADRAO,
  cpfMascarado,
  json,
  problema,
  simularApi,
  type Cenario,
} from '../fixtures/notas-do-enem';
import { PERMISSOES_DO_LEANDRO } from '../support/permissoes';
import {
  abrir,
  cartaoDeImportacao,
  escolherEdicao,
} from '../support/passos-da-tela-de-notas-do-enem';

async function abrirLista(page: Page, cenario: Cenario = {}) {
  const registro = await simularApi(page, cenario);
  await abrir(page);
  await escolherEdicao(cartaoDeImportacao(page), 'Importações de notas desta edição');
  return registro;
}

test('mostra o total e percorre as duas inscrições pelo teclado', async ({ page }) => {
  const registro = await abrirLista(page, { paginarInscricoesSemLinha: true });
  const secao = page.locator('sel-inscricoes-ainda-sem-linha');
  await expect(secao.getByText('Total de inscrições: 2')).toBeVisible();
  await expect(secao.getByText(FERNANDA.nome)).toBeVisible();
  await expect(secao.getByText(cpfMascarado(FERNANDA.cpf))).toBeVisible();
  const proximo = secao.getByRole('button', { name: 'Próximo' });
  await proximo.focus();
  await page.keyboard.press('Enter');
  await expect(secao.getByText(HELENA.nome)).toBeVisible();
  const anterior = secao.getByRole('button', { name: 'Anterior' });
  await anterior.focus();
  await page.keyboard.press('Enter');
  await expect(secao.getByText(FERNANDA.nome)).toBeVisible();
  expect(registro.listas).toHaveLength(3);
  expect(new URL(registro.listas[1]).searchParams.get('direction')).toBe('next');
  expect(new URL(registro.listas[2]).searchParams.get('direction')).toBe('prev');
});

test('omite nome e CPF sem deixar colunas ou células vazias', async ({ page }) => {
  await abrirLista(page, {
    inscricoesSemLinha: { ...json(inscricoesSemLinha(false)), headers: { 'X-Total-Count': '2' } },
  });
  const secao = page.locator('sel-inscricoes-ainda-sem-linha');
  await expect(secao.getByRole('columnheader')).toHaveText(['Inscrição']);
  await expect(secao.locator('tbody td')).toHaveCount(2);
  await expect(secao).not.toContainText('Nome');
  await expect(secao).not.toContainText('CPF');
  await expect(secao).not.toContainText('oculto');
});

test('apresenta identificações disponíveis na página mista', async ({ page }) => {
  await abrirLista(page, { inscricoesSemLinha: json(inscricoesSemLinhaComIdentificacaoVariada()) });
  const tabela = page.locator('sel-inscricoes-ainda-sem-linha table');
  await expect(tabela.getByRole('columnheader')).toHaveText(['Inscrição', 'Nome', 'CPF']);
  const linhas = tabela.locator('tbody tr');
  await expect(linhas.nth(0).locator('[data-label="Nome"]')).toHaveText(FERNANDA.nome);
  await expect(linhas.nth(1).locator('[data-label="Nome"]')).toHaveText('Nome não informado');
  await expect(linhas.nth(1).locator('[data-label="CPF"]')).toHaveText(cpfMascarado(HELENA.cpf));
  const aviso = linhas.nth(2).locator('[data-label="Nome e CPF"]');
  await expect(aviso).toHaveText('Nome e CPF não informados');
  await expect(aviso).toHaveAttribute('colspan', '2');
  await expect(aviso).toHaveAttribute(
    'headers',
    'inscricoes-sem-linha-nome inscricoes-sem-linha-cpf',
  );
  await expect(tabela).not.toContainText('Sem permissão');
});

test('a página mista é acessível e não transborda em 320 pixels', async ({ page }) => {
  await abrirLista(page, { inscricoesSemLinha: json(inscricoesSemLinhaComIdentificacaoVariada()) });
  await expect(page.locator('sel-inscricoes-ainda-sem-linha table')).toBeVisible();
  expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  await page.setViewportSize({ width: 320, height: 720 });
  expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  expect(await transbordo(page)).toBe(false);
  const aviso = page.locator('sel-inscricoes-ainda-sem-linha [data-label="Nome e CPF"]');
  await expect(aviso).toBeVisible();
  await expect(aviso).toHaveText('Nome e CPF não informados');
});

test('sem a capacidade de consultar o retorno a lista não aparece nem é consultada', async ({
  page,
}) => {
  const registro = await simularApi(page, {
    permissoes: PERMISSOES_DO_LEANDRO,
    capacidades: { ...CAPACIDADES_PADRAO, consultarRetornoDoInep: false },
  });
  await abrir(page);
  await expect(
    cartaoDeImportacao(page).getByRole('button', { name: 'Importar notas' }),
  ).toBeVisible();
  await expect(page.locator('sel-inscricoes-ainda-sem-linha')).toHaveCount(0);
  expect(registro.listas).toEqual([]);
});

test('informa quando todas as inscrições aparecem nos arquivos', async ({ page }) => {
  await abrirLista(page);
  const secao = page.locator('sel-inscricoes-ainda-sem-linha');
  await expect(secao.getByText('Nenhuma inscrição sem linha nesta edição')).toBeVisible();
  await expect(secao.getByRole('table')).toHaveCount(0);
});

test('oferece nova tentativa após falha de leitura', async ({ page }) => {
  const registro = await abrirLista(page, { inscricoesSemLinha: problema(500, 'falha', 'Falha') });
  const secao = page.locator('sel-inscricoes-ainda-sem-linha');
  await expect(secao.getByText('Não foi possível carregar as inscrições')).toBeVisible();
  await secao.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect.poll(() => registro.listas.length).toBe(2);
});
