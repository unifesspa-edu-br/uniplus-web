import { expect, test } from '@playwright/test';
import { cadastroDaBanca, cadastrosVariados } from '../fixtures/lista-da-banca';
import { problema } from '../support/api-da-lista-da-banca';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import {
  abrirListaDaBanca,
  aviso,
  botaoDeAssumir,
  filtro,
  teclarEm,
  temIndicacaoDeFoco,
} from '../support/tela-da-lista-da-banca';

test.describe('Lista da banca de análise: uso só pelo teclado', () => {
  test('filtra pela situação e assume, com o foco no aviso', async ({ page }) => {
    const servidor = await abrirListaDaBanca(page, { cadastros: cadastrosVariados() });
    await tabularAte(page, filtro(page, 'Situação'));
    await page.keyboard.type('Dis');
    await expect(page.getByRole('row')).toHaveCount(3);

    await tabularAte(page, botaoDeAssumir(page));
    expect(await temIndicacaoDeFoco(botaoDeAssumir(page))).toBe(true);
    await page.keyboard.press('Enter');

    await expect(page.locator('div[tabindex="-1"]:focus')).toContainText('Cadastro assumido');
    expect(servidor.pedidos('POST', '/assuncao')).toHaveLength(1);
  });

  test('a recusa leva o foco ao aviso', async ({ page }) => {
    const servidor = await abrirListaDaBanca(page, { cadastros: [cadastroDaBanca(1)] });
    const codigo = 'uniplus.selecao.avaliacao.limite_atingido';
    servidor.recusaDoEnvio = problema(422, codigo, 'Limite de cadastros atingido.');

    await teclarEm(page, botaoDeAssumir(page));

    await expect(aviso(page, 'Limite de cadastros atingido.')).toBeVisible();
    await expect(page.locator('div[tabindex="-1"]:focus')).toContainText(
      'Limite de cadastros atingido.',
    );
  });
});
