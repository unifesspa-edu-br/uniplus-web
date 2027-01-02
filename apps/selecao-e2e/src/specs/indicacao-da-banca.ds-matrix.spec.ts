import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  ROTA_DA_INDICACAO,
  servidorDaIndicacao,
  simularAIndicacao,
} from '../support/api-da-indicacao';
import { conferirAcessibilidadeDaTela } from '../support/passo-das-bancas';
import { medirPalavras } from '../support/medicoes-do-passo';
import { instalarPreferencia, temaDoProject } from '../support/tema';

test.describe('Indicação da banca pela unidade — matriz DS @ds', () => {
  for (const largura of [1366, 1024]) {
    test(`mantém as palavras da tabela inteiras a ${largura} px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: largura, height: 900 });
      await instalarPreferencia(page, temaDoProject(testInfo.project.name));
      const servidor = servidorDaIndicacao();
      servidor.pessoas = servidor.pessoas.map((pessoa) => ({
        ...pessoa,
        banca: { id: 'banca-1', numero: 1 },
      }));
      await simularAIndicacao(page, servidor);
      await page.goto(ROTA_DA_INDICACAO);
      const tabela = page.getByRole('region', { name: 'Pessoas da análise' });
      await expect(tabela.locator('tbody tr')).toHaveCount(2);
      const celulas = tabela.locator(
        'thead th:not(:has(.sr-only)), tbody td[data-label="Situação"], tbody td[data-label="Modalidade"], tbody td[data-label="Banca"]',
      );
      const palavras = await medirPalavras(celulas);
      expect(palavras.map(({ palavra }) => palavra)).toEqual(
        expect.arrayContaining(['Situação', 'Modalidade', 'Banca', 'Espera', 'LB', '1']),
      );
      expect(palavras.filter(({ linhas }) => linhas !== 1)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        largura,
      );
    });
  }

  test('a lista e a confirmação cumprem axe, reflow e o uso pelo teclado', async ({
    page,
  }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
    await simularAIndicacao(page, servidorDaIndicacao());
    await page.goto(ROTA_DA_INDICACAO);
    const todas = page.getByRole('checkbox', { name: 'Selecionar todas desta página' });
    await expect(todas).toBeVisible();
    await conferirAcessibilidadeDaTela(page);

    const indicar = page.getByRole('button', { name: 'Indicar banca para 2 pessoas' });
    await selecionarPeloTeclado(page, todas, indicar);
    await page.keyboard.press('Enter');
    const janela = page.getByRole('dialog', { name: 'Indicar a banca' });
    await expect(janela.getByRole('button', { name: 'Fechar' })).toBeFocused();
    await expect(janela).toContainText('Indicar 2 pessoas da chamada 1 para a Banca 1?');
    await expect(janela).toContainText('Zilda Exemplo (Presidência)');
    await conferirAcessibilidadeDaTela(page);

    await conferirEscolhaPeloPonteiro(page);
    await page.keyboard.press('Escape');
    await expect(janela).toBeHidden();
    await expect(indicar).toBeFocused();
  });
});

/** Marca todas com o espaço e percorre com o Tab cada pessoa até o botão de indicar. */
async function selecionarPeloTeclado(page: Page, todas: Locator, indicar: Locator): Promise<void> {
  await todas.focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('status').filter({ hasText: '2 pessoas selecionadas.' })).toHaveCount(
    1,
  );
  await page.keyboard.press('Tab');
  await expect(page.getByRole('region', { name: 'Pessoas da análise' })).toBeFocused();
  for (const numero of ['2027000001', '2027000002']) {
    const nome = `Inscrição ${numero}, chamada 1`;
    await page.keyboard.press('Tab');
    await expect(page.getByRole('checkbox', { name: nome })).toBeFocused();
  }
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Limpar seleção' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(indicar).toBeFocused();
}

/** A pessoa clica no círculo desenhado ou no texto da opção. */
async function conferirEscolhaPeloPonteiro(page: Page): Promise<void> {
  const opcao = page.locator('label.radio').filter({ hasText: 'Banca 1' });
  await opcao.locator('.radio__dot').click();
  await expect(page.getByRole('radio', { name: 'Banca 1' })).toBeChecked();
}
