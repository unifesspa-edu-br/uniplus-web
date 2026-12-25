import { expect, test } from '@playwright/test';
import {
  ROTA_DOS_CONVOCADOS,
  servidorDosConvocados,
  simularOsConvocados,
} from '../support/api-dos-convocados';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import { teclarEm, temIndicacaoDeFoco } from '../support/tela-da-lista-da-banca';

test.describe('Convocados para a avaliação biopsicossocial: uso só pelo teclado', () => {
  test('filtra, busca, retira o filtro e percorre a lista com o foco visível', async ({ page }) => {
    const servidor = servidorDosConvocados();
    await simularOsConvocados(page, servidor);
    await page.goto(ROTA_DOS_CONVOCADOS);
    const auditiva = page.getByRole('button', { name: /Deficiência auditiva 1/ });
    await expect(auditiva).toBeVisible();

    await teclarEm(page, auditiva, 'Space');
    await expect(auditiva).toHaveAttribute('aria-pressed', 'true');
    expect(await temIndicacaoDeFoco(auditiva)).toBe(true);

    const busca = page.getByRole('searchbox', { name: /Buscar por nome/ });
    await tabularAte(page, busca);
    await page.keyboard.type('ágata');
    await expect(page.getByRole('button', { name: /Retirar o filtro Busca/ })).toBeVisible();

    const retirar = page.getByRole('button', { name: /Retirar o filtro Deficiência/ });
    await teclarEm(page, retirar);
    await expect(retirar).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Retirar o filtro Busca/ })).toBeFocused();

    await tabularAte(
      page,
      page.getByRole('region', { name: 'Convocados para a avaliação biopsicossocial' }),
    );
    await expect.poll(() => servidor.consultas.at(-1)?.corpo).toEqual({ busca: 'ágata' });
  });
});
