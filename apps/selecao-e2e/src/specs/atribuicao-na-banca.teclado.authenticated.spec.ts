import { expect, test } from '@playwright/test';
import { OPCAO_DA_FERNANDA } from '../fixtures/atribuicao-na-banca';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import {
  abrirComoPresidencia,
  botaoDeAtribuir,
  botaoDeConfirmar,
  caixaDaLinha,
  campoDaJustificativa,
  campoDaPessoa,
  dialogo,
} from '../support/tela-da-atribuicao-na-banca';
import { teclarEm, temIndicacaoDeFoco } from '../support/tela-da-lista-da-banca';

test.describe('Atribuição na banca de análise: uso só pelo teclado', () => {
  test('marca, escolhe a pessoa, justifica e atribui', async ({ page }) => {
    const servidor = await abrirComoPresidencia(page);
    await teclarEm(page, caixaDaLinha(page, 1), 'Space');
    await expect(caixaDaLinha(page, 1)).toBeChecked();

    await teclarEm(page, botaoDeAtribuir(page));
    await tabularAte(page, campoDaPessoa(page));
    await page.keyboard.type('Fernanda');
    await expect(campoDaPessoa(page).locator('option:checked')).toHaveText(OPCAO_DA_FERNANDA);
    await tabularAte(page, campoDaJustificativa(page));
    await page.keyboard.type('Divisão do trabalho.');
    await teclarEm(page, botaoDeConfirmar(page));

    await expect(dialogo(page)).toBeHidden();
    await expect(page.locator('div[tabindex="-1"]:focus')).toContainText('1 cadastro atribuído');
    expect(servidor.pedidos('POST', '/atribuicoes')).toHaveLength(1);
  });

  test('o foco é visível e volta ao botão quando o diálogo é fechado', async ({ page }) => {
    await abrirComoPresidencia(page);
    await teclarEm(page, caixaDaLinha(page, 1), 'Space');
    await tabularAte(page, botaoDeAtribuir(page));
    expect(await temIndicacaoDeFoco(botaoDeAtribuir(page))).toBe(true);

    await page.keyboard.press('Enter');
    await expect(dialogo(page)).toBeVisible();
    await page.keyboard.press('Escape');

    await expect(dialogo(page)).toBeHidden();
    await expect(botaoDeAtribuir(page)).toBeFocused();
  });
});
