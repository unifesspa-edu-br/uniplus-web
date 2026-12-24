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
});
