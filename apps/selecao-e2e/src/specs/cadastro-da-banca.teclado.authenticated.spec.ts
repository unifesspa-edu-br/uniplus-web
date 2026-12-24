import { expect, test } from '@playwright/test';
import { cadastroDaBanca } from '../fixtures/lista-da-banca';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import { ServidorDoCadastro } from '../support/api-do-cadastro-da-banca';
import { abrirPagina, teclarEm, temIndicacaoDeFoco } from '../support/tela-da-lista-da-banca';
import { botaoDoArquivo, simularArmazenamento } from '../support/tela-do-cadastro-da-banca';

test.describe('Cadastro da banca de análise: uso só pelo teclado', () => {
  test('abre o cadastro pela lista, abre um arquivo e volta', async ({ page }) => {
    await simularArmazenamento(page);
    const cadastros = [cadastroDaBanca(1, { situacao: 'EM_ANALISE', atribuidaAMim: true })];
    await abrirPagina(page, new ServidorDoCadastro({ cadastros }));

    await teclarEm(
      page,
      page.getByRole('link', {
        name: /^Abrir o cadastro da inscrição 2027000001, Pessoa Candidata 1,/,
      }),
    );
    await tabularAte(page, botaoDoArquivo(page, 'Abrir'));
    expect(await temIndicacaoDeFoco(botaoDoArquivo(page, 'Abrir'))).toBe(true);
    const aba = page.waitForEvent('popup');
    await page.keyboard.press('Enter');
    await expect(await aba).toHaveURL(/forma=PARA_VER$/);
    await (await aba).close();

    await expect(botaoDoArquivo(page, 'Abrir')).toBeFocused();
    const voltar = page.getByRole('link', { name: 'Voltar aos cadastros da banca' });
    await tabularAte(page, voltar, 'Shift+Tab');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('table')).toBeVisible();
  });
});
