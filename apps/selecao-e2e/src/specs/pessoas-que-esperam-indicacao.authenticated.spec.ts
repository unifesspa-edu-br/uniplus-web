import { expect, test, type Page } from '@playwright/test';
import { PRIMEIRA } from '../support/api-da-indicacao';
import { ID_DA_BANCA_DECLARADA, servidorDoModo } from '../support/api-do-modo-de-distribuicao';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import {
  NOME_DA_ANALISE,
  TEXTO_DA_FALHA,
  TEXTO_DA_QUANTIDADE,
  abrirComResumo,
  resumoSimulado,
} from '../support/pessoas-que-esperam-indicacao';
import {
  ID_DO_PROCESSO_COMPLETO,
  PROCESSO_PUBLICADO_COMPLETO,
} from '../fixtures/processo-publicado-completo';

const cartao = (page: Page) => page.getByRole('article', { name: NOME_DA_ANALISE });
const caminho = (page: Page) =>
  cartao(page).getByRole('link', { name: `Indicar a banca das pessoas de ${NOME_DA_ANALISE}` });

test.describe('Pessoas que esperam indicação da banca', () => {
  test('mostra a quantidade com o nome da análise e abre sua indicação pelo teclado', async ({
    page,
  }) => {
    const servidor = resumoSimulado();
    await abrirComResumo(page, servidor, { indicar: true, modo: servidorDoModo(true) });
    const quantidade = cartao(page).locator('sel-pessoas-que-esperam-indicacao p');
    await expect(quantidade).toHaveText(`${TEXTO_DA_QUANTIDADE} de ${NOME_DA_ANALISE}`);
    await expect(cartao(page)).not.toContainText(PRIMEIRA.nome);
    await expect(cartao(page)).not.toContainText(PRIMEIRA.numeroInscricao);
    const fase = PROCESSO_PUBLICADO_COMPLETO.cronogramaFases[0].id;
    const destino = `/acompanhamento/processos/${ID_DO_PROCESSO_COMPLETO}/fases/${fase}/analises/${ID_DA_BANCA_DECLARADA}/indicacao`;
    await expect(caminho(page)).toHaveAttribute('href', destino);
    await tabularAte(page, caminho(page));
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`${destino}$`));
  });

  test('sem permissão não mostra a quantidade nem consulta o resumo', async ({ page }) => {
    const servidor = resumoSimulado();
    await abrirComResumo(page, servidor);
    await expect(cartao(page).locator('sel-pessoas-que-esperam-indicacao')).toHaveCount(0);
    expect(servidor.pedidos).toBe(0);
  });

  test('no modo automático não mostra a quantidade nem consulta o resumo', async ({ page }) => {
    const servidor = resumoSimulado();
    const modo = servidorDoModo(true);
    modo.modo = 'AUTOMATICA';
    await abrirComResumo(page, servidor, { indicar: true, modo });
    await expect(cartao(page)).toContainText('escolha automática');
    await expect(cartao(page).locator('sel-pessoas-que-esperam-indicacao')).toHaveCount(0);
    expect(servidor.pedidos).toBe(0);
  });

  test('permite tentar novamente pelo teclado sem perder o restante do cartão', async ({
    page,
  }) => {
    const servidor = resumoSimulado();
    servidor.falha = true;
    await abrirComResumo(page, servidor, { indicar: true });
    await expect(cartao(page).getByText(TEXTO_DA_FALHA)).toBeVisible();
    await expect(cartao(page)).toContainText('Quantidade de bancas: 2');
    await expect(caminho(page)).toBeVisible();
    servidor.falha = false;
    const tentar = cartao(page).getByRole('button', { name: 'Tentar novamente' });
    await tabularAte(page, tentar);
    await page.keyboard.press('Enter');
    await expect(cartao(page).getByText(TEXTO_DA_QUANTIDADE)).toBeVisible();
    expect(servidor.pedidos).toBe(2);
  });

  test('ao voltar à aba consulta a quantidade atualizada', async ({ page }) => {
    const servidor = resumoSimulado();
    await abrirComResumo(page, servidor, { indicar: true });
    await expect(cartao(page).getByText(TEXTO_DA_QUANTIDADE)).toBeVisible();
    await caminho(page).click();
    await expect(page).toHaveURL(/\/indicacao$/);
    servidor.indicacao.pessoas.pop();
    await page.goBack();
    await expect(cartao(page).getByText('11 pessoas esperam a indicação da banca')).toBeVisible();
    expect(servidor.pedidos).toBeGreaterThanOrEqual(2);
  });
});
