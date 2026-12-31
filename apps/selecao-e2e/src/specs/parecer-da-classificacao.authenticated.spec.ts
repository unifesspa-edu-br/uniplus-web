import { expect, test, type Page } from '@playwright/test';
import { assertReflowContract, runAxeWcagAA } from '@uniplus/shared-e2e';
import { ID_DO_PROCESSO_COMPLETO } from '../fixtures/processo-publicado-completo';
import {
  BANCA_DA_CLASSIFICACAO,
  CALCULO,
  FASE_DA_CLASSIFICACAO,
  INSCRICOES_ELIMINADAS,
  MOTIVO_DESFAVORAVEL,
  mockarParecerDaClassificacao,
} from '../support/api-do-parecer-da-classificacao';
import { problema } from '../support/api-do-parecer-dos-documentos';
import { instalarPreferencia } from '../support/tema';

const URL = `/processo-seletivo/${ID_DO_PROCESSO_COMPLETO}/fases/${FASE_DA_CLASSIFICACAO}/bancas/${BANCA_DA_CLASSIFICACAO}/parecer-da-classificacao`;

async function abrir(page: Page) {
  const simulacao = await mockarParecerDaClassificacao(page);
  await page.goto(URL);
  await expect(page.getByRole('table')).toBeVisible();
  return simulacao;
}

async function abrirDesfavoravelDaPagina(page: Page) {
  await page.getByRole('button', { name: 'Parecer desfavorável nesta página (2)' }).click();
  return page.getByRole('dialog');
}

test('a banca vê número, sentido e causas, sem CPF', async ({ page }) => {
  await abrir(page);
  const tabela = page.getByRole('table');
  await expect(tabela.getByText('2027000002')).toBeVisible();
  await expect(tabela.getByText('Redação abaixo de 400 pontos').first()).toBeVisible();
  await expect(tabela).not.toContainText(/CPF|\d{3}\.\d{3}\.\d{3}-\d{2}|\*{3}\./);
});

test('sem o número, cada inscrição é identificada e a tela diz que ele falta', async ({ page }) => {
  await mockarParecerDaClassificacao(page, 'sem-numero');
  await page.goto(URL);
  const tabela = page.getByRole('table');
  await expect(tabela.getByText('sem número, código 0000E1')).toBeVisible();
  await expect(
    tabela.getByRole('button', {
      name: 'Dar parecer na inscrição sem número, código 0000E1',
    }),
  ).toBeVisible();
});

test('a quem a API recusa a lista, a tela explica que não há acesso', async ({ page }) => {
  await mockarParecerDaClassificacao(page, 'recusado');
  await page.goto(URL);
  await expect(
    page.getByText('Você não tem acesso ao parecer da classificação desta banca.').first(),
  ).toBeVisible();
});

test('o parecer desfavorável em conjunto envia motivo, itens e texto', async ({ page }) => {
  const { envios } = await abrir(page);
  const dialogo = await abrirDesfavoravelDaPagina(page);
  await dialogo.getByLabel('Motivo').selectOption(MOTIVO_DESFAVORAVEL);
  const itens = dialogo.getByRole('textbox', { name: 'Itens do edital descumpridos (opcional)' });
  await itens.fill('3.8');
  await itens.press('Enter');
  await dialogo.getByLabel('Texto complementar').fill('Redação abaixo do mínimo.');
  await dialogo
    .getByRole('button', { name: 'Registrar parecer desfavorável em 2 inscrições' })
    .click();

  await expect.poll(() => envios.length).toBe(1);
  expect(envios[0].corpo).toEqual({
    calculoId: CALCULO,
    motivoId: MOTIVO_DESFAVORAVEL,
    inscricaoIds: INSCRICOES_ELIMINADAS,
    itensDescumpridos: ['3.8'],
    textoComplementar: 'Redação abaixo do mínimo.',
  });
  expect(envios[0].chave).toBeTruthy();
  await expect(page.getByText('2 pareceres registrados.').first()).toBeVisible();
});

test('o motivo não vem escolhido e o parecer individual envia a inscrição', async ({ page }) => {
  const { envios } = await abrir(page);
  await page.getByRole('button', { name: 'Dar parecer na inscrição 2027000001' }).click();
  const dialogo = page.getByRole('dialog');
  const motivo = dialogo.getByLabel('Motivo');
  await expect(motivo).toHaveValue('');
  const registrar = dialogo.getByRole('button', { name: 'Registrar parecer favorável' });
  await expect(registrar).toHaveAttribute('aria-disabled', 'true');
  const valor = '00000000-0000-4000-8000-0000000000d1';
  await motivo.selectOption(valor);
  await registrar.click();
  await expect.poll(() => envios.length).toBe(1);
  expect(envios[0].corpo).toEqual({
    calculoId: CALCULO,
    motivoId: valor,
    inscricaoIds: ['00000000-0000-4000-8000-0000000000e0'],
  });
  await expect(page.getByText('1 parecer registrado.').first()).toBeVisible();
});

test('o cálculo refeito explica a recusa e atualiza a situação', async ({ page }) => {
  const simulacao = await abrir(page);
  const codigo = 'uniplus.selecao.classificacao.calculo_substituido';
  simulacao.recusa = problema(409, codigo, 'Cálculo substituído');
  const dialogo = await abrirDesfavoravelDaPagina(page);
  await dialogo.getByLabel('Motivo').selectOption(MOTIVO_DESFAVORAVEL);
  simulacao.calculoRefeito = true;
  await dialogo
    .getByRole('button', { name: 'Registrar parecer desfavorável em 2 inscrições' })
    .click();
  await expect(
    dialogo.getByText('A classificação foi calculada de novo.', { exact: false }),
  ).toBeVisible();
  await expect.poll(() => simulacao.leiturasDaSituacao).toBeGreaterThan(1);
});

test('a recusa dos itens fica associada ao campo', async ({ page }) => {
  const simulacao = await abrir(page);
  const codigo = 'uniplus.validacao.tamanho';
  const mensagem = 'O item do edital na posição 1 deve ter no máximo 20 caracteres.';
  simulacao.recusa = problema(422, codigo, 'Itens inválidos', [
    { code: codigo, message: mensagem, field: 'itensDescumpridos[0]' },
  ]);
  const dialogo = await abrirDesfavoravelDaPagina(page);
  await dialogo.getByLabel('Motivo').selectOption(MOTIVO_DESFAVORAVEL);
  await dialogo
    .getByRole('button', { name: 'Registrar parecer desfavorável em 2 inscrições' })
    .click();
  const itens = dialogo.getByRole('textbox', { name: 'Itens do edital descumpridos (opcional)' });
  await expect(itens).toHaveAttribute('aria-invalid', 'true');
  await expect(itens).toHaveAccessibleDescription(/no máximo 20 caracteres/);
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
});

test('o diálogo abre e fecha pelo teclado e devolve o foco', async ({ page }) => {
  await abrir(page);
  const botao = page.getByRole('button', { name: 'Dar parecer na inscrição 2027000001' });
  await botao.focus();
  await page.keyboard.press('Enter');
  const dialogo = page.getByRole('dialog');
  await expect(dialogo).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();
  await expect(botao).toBeFocused();
});

test('tela e diálogo atendem WCAG AA e refluxo a 320 px', async ({ page }) => {
  await instalarPreferencia(page, 'contrast');
  await abrir(page);
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
  await page.setViewportSize({ width: 320, height: 720 });
  await assertReflowContract(page);
  await abrirDesfavoravelDaPagina(page);
  expect((await runAxeWcagAA(page)).violations).toEqual([]);
});
