import { expect, test } from '@playwright/test';
import {
  CAUSAS_DA_RECUSA,
  ITEM_DA_CLASSIFICACAO,
  PROCESSO_DA_CLASSIFICACAO,
  mockarApiDaClassificacao,
  novoServidorDaClassificacao,
} from '../support/api-da-classificacao';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import { conferirAcessibilidadeDaTela } from '../support/passo-das-bancas';

/**
 * O login usa o Keycloak local preparado; a API da classificação é servida por rota. O cálculo em
 * si é provado no backend: aqui se prova o que a pessoa vê e faz na tela.
 */

const ITENS = `/processo-seletivo/${PROCESSO_DA_CLASSIFICACAO}/classificacao`;
const CALCULAR = 'Calcular a classificação';

test.describe('Cálculo da classificação de um item — matriz DS @ds', () => {
  test('a pessoa abre o item, calcula e confere os totais', async ({ page }) => {
    const servidor = novoServidorDaClassificacao();
    await mockarApiDaClassificacao(page, servidor);
    await page.goto(ITENS);
    await expect(page.getByRole('link', { name: 'Resultado preliminar' })).toBeVisible();
    await conferirAcessibilidadeDaTela(page);
    await page.getByRole('link', { name: 'Resultado preliminar' }).click();
    await expect(page).toHaveURL(new RegExp(`${ITEM_DA_CLASSIFICACAO}$`));
    await expect(page.getByRole('heading', { name: 'Nenhum cálculo registrado' })).toBeVisible();
    await conferirAcessibilidadeDaTela(page);

    await page.getByRole('button', { name: CALCULAR }).click();

    await expect(page.getByText('Cálculo nº 1 registrado.')).toBeVisible();
    await expect(page.getByText('Classificação calculada')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Medicina — Concluída' })).toBeVisible();
    await expect(page.getByRole('table', { name: 'Medicina — Concluída' })).toBeVisible();
    expect(servidor.chavesDosPedidos).toHaveLength(1);
    expect(servidor.chavesDosPedidos[0]).not.toBe('');
    await conferirAcessibilidadeDaTela(page);
  });

  test('o cálculo é pedido só com o teclado', async ({ page }) => {
    const servidor = novoServidorDaClassificacao();
    await mockarApiDaClassificacao(page, servidor);
    await page.goto(`${ITENS}/${ITEM_DA_CLASSIFICACAO}`);
    await expect(page.getByRole('heading', { name: 'Nenhum cálculo registrado' })).toBeVisible();

    await tabularAte(page, page.getByRole('button', { name: CALCULAR }));
    await page.keyboard.press('Enter');

    await expect(page.getByText('Cálculo nº 1 registrado.')).toBeVisible();
    await tabularAte(page, page.getByRole('link', { name: 'Ver as pessoas do curso Medicina' }));
    await page.keyboard.press('Enter');
    await expect(page.getByRole('table', { name: 'Pessoas do curso Medicina' })).toBeVisible();
  });

  test('a recusa traz todas as causas, recebe o foco e leva às inscrições', async ({ page }) => {
    await mockarApiDaClassificacao(page, novoServidorDaClassificacao(true));
    await page.goto(`${ITENS}/${ITEM_DA_CLASSIFICACAO}`);

    await page.getByRole('button', { name: CALCULAR }).press('Enter');

    for (const causa of CAUSAS_DA_RECUSA) {
      await expect(page.getByText(causa.message)).toBeVisible();
    }
    await expect(page.locator('[data-recusa-geral]')).toBeFocused();
    await expect(page.getByRole('link', { name: /^Ver inscrições:/ })).toHaveCount(2);
    await expect(page.getByRole('heading', { name: 'Nenhum cálculo registrado' })).toBeVisible();
    await conferirAcessibilidadeDaTela(page);
  });

  test('a pessoa abre as pessoas de um curso e filtra os eliminados', async ({ page }) => {
    const servidor = novoServidorDaClassificacao();
    servidor.calculado = true;
    await mockarApiDaClassificacao(page, servidor);
    await page.goto(`${ITENS}/${ITEM_DA_CLASSIFICACAO}`);

    await page.getByRole('link', { name: 'Ver as pessoas do curso Medicina' }).click();

    await expect(page.getByRole('table', { name: 'Pessoas do curso Medicina' })).toBeVisible();
    await expect(page.getByRole('rowheader', { name: '2027-000005' })).toBeVisible();
    await conferirAcessibilidadeDaTela(page);

    await page.getByRole('combobox', { name: 'Situação da pessoa' }).selectOption('ELIMINADA');

    await expect(page).toHaveURL(/situacao=ELIMINADA/);
    await expect(page.getByRole('rowheader', { name: '2027-000030' })).toBeVisible();
    await expect(page.getByRole('rowheader', { name: '2027-000005' })).toHaveCount(0);
    await conferirAcessibilidadeDaTela(page);
  });

  test('a pessoa abre as edições do ENEM de uma inscrição', async ({ page }) => {
    const servidor = novoServidorDaClassificacao();
    servidor.calculado = true;
    await mockarApiDaClassificacao(page, servidor);
    await page.goto(`${ITENS}/${ITEM_DA_CLASSIFICACAO}`);
    await page.getByRole('link', { name: 'Ver as pessoas do curso Medicina' }).click();

    await page.getByRole('link', { name: '2027-000005' }).click();

    await expect(page.getByRole('heading', { name: 'ENEM 2026 — edição usada' })).toBeVisible();
    await expect(page.getByRole('table', { name: 'Notas por área, ENEM 2026' })).toBeVisible();
    await conferirAcessibilidadeDaTela(page);
  });

  test('quem não vê modalidade é avisado do que a lista esconde', async ({ page }) => {
    const servidor = novoServidorDaClassificacao();
    servidor.calculado = true;
    servidor.semModalidade = true;
    await mockarApiDaClassificacao(page, servidor);
    await page.goto(`${ITENS}/${ITEM_DA_CLASSIFICACAO}`);

    await page.getByRole('link', { name: 'Ver as pessoas do curso Medicina' }).click();

    await expect(page.getByText('Dados que a sua conta não vê')).toBeVisible();
    await expect(page.getByText(/permissão para dados sensíveis/)).toBeVisible();
    await expect(page.getByRole('rowheader', { name: '2027-000005' })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Modalidade' })).toHaveCount(0);
    await expect(page.getByText('Ampla concorrência')).toHaveCount(0);
    await conferirAcessibilidadeDaTela(page);
  });
});
