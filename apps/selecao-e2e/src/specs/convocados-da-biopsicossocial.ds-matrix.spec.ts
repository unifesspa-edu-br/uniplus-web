import { expect, test } from '@playwright/test';
import {
  ROTA_DOS_CONVOCADOS,
  servidorDosConvocados,
  simularOsConvocados,
} from '../support/api-dos-convocados';
import { conferirAcessibilidadeDaTela } from '../support/passo-das-bancas';
import { instalarPreferencia, temaDoProject } from '../support/tema';

test.describe('Convocados para a avaliação biopsicossocial — matriz DS @ds', () => {
  test('os totais, os filtros e a lista cumprem axe e reflow', async ({ page }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
    await simularOsConvocados(page, servidorDosConvocados());
    await page.goto(ROTA_DOS_CONVOCADOS);
    await expect(page.getByText('Ágata Exemplo da Silva')).toBeVisible();
    await conferirAcessibilidadeDaTela(page);

    await page.getByRole('searchbox', { name: /Buscar por nome/ }).fill('ninguém');

    await expect(page.getByText('Nenhuma pessoa atende aos filtros.')).toBeVisible();
    await conferirAcessibilidadeDaTela(page);
  });
});
