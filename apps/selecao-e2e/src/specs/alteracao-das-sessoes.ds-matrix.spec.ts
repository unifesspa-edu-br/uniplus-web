import { expect, test, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { ACOES, SESSAO_POR_VIDEO } from '../fixtures/sessoes-da-banca';
import { ampliarPara200PorCento } from '../support/ampliacao';
import { abrirAgenda } from '../support/api-das-sessoes-da-banca';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import { instalarPreferencia, temaDoProject } from '../support/tema';

const NEGADA = {
  permitida: false,
  motivo: 'Esta sessão já começou e não pode mais ter a data, o horário nem a entrevista mudados.',
};
const ACOES_PARCIAIS = { ...ACOES, alterarDados: NEGADA, alterarLinkDaEntrevista: NEGADA };

async function dialogoDeAlterar(page: Page): Promise<void> {
  await abrirAgenda(page, { sessoes: [{ ...SESSAO_POR_VIDEO, acoes: ACOES_PARCIAIS }] });
  await page.getByRole('button', { name: 'Alterar' }).click();
  await expect(page.getByRole('dialog', { name: 'Alterar sessão' })).toBeVisible();
}

test.describe('Alteração das sessões: acessibilidade e largura @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
  });

  test('o diálogo de alterar não tem violação WCAG 2.1 AA', async ({ page }) => {
    await dialogoDeAlterar(page);

    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  });

  test('o diálogo de alterar cabe em 320 px e com ampliação de 200%', async ({ page }) => {
    await dialogoDeAlterar(page);

    await page.setViewportSize({ width: 320, height: 720 });
    expect(await transbordo(page)).toBe(false);
    await ampliarPara200PorCento(page);
    expect(await transbordo(page)).toBe(false);
  });
});
