import { expect, test } from '@playwright/test';
import { PROCESSO_ID } from '../fixtures/processo-da-revisao';
import { prepararRascunho } from '../support/api-do-rascunho-acessivel';
import {
  botaoCadastrarProcesso,
  dialogoDeCadastro,
} from '../support/cadastro-do-processo-do-rascunho';
import {
  conferirAcessibilidade,
  conferirLeiaute,
  tabularAte,
} from '../support/cenario-das-regras-de-comprovacao';
import {
  conferirFocoNoDialogo,
  conferirFocoVisivel,
} from '../support/teclado-do-rascunho-acessivel';

test('cadastro acessível pelo teclado apresenta todas as causas @ds', async ({ page }, info) => {
  await prepararRascunho(page, info.project.name);
  await page.goto(`/processo-seletivo/rascunhos/${PROCESSO_ID}`);
  const botao = botaoCadastrarProcesso(page);
  await tabularAte(page, botao);
  await conferirFocoVisivel(page);
  await page.keyboard.press('Enter');
  await expect(dialogoDeCadastro(page)).toBeVisible();
  await conferirFocoNoDialogo(page);
  await conferirAcessibilidade(page);
  await page.keyboard.press('Escape');
  await expect(botao).toBeFocused();
  await page.keyboard.press('Enter');
  await dialogoDeCadastro(page).getByRole('button', { name: 'Cadastrar', exact: true }).click();
  await expect(page.getByText('Primeira causa')).toBeVisible();
  await expect(page.getByText('Segunda causa')).toBeVisible();
  await conferirAcessibilidade(page);
});

test('cadastro e confirmação cabem com zoom de 200% @ds', async ({ page }, info) => {
  await prepararRascunho(page, info.project.name);
  await page.setViewportSize({ width: 640, height: 450 });
  await page.goto(`/processo-seletivo/rascunhos/${PROCESSO_ID}`);
  await page.evaluate(() => {
    document.documentElement.style.zoom = '2';
  });
  await expect(botaoCadastrarProcesso(page)).toBeVisible();
  await conferirLeiaute(page);
  await botaoCadastrarProcesso(page).click();
  await expect(dialogoDeCadastro(page)).toBeVisible();
  await conferirLeiaute(page);
});
