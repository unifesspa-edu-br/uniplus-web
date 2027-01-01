import { expect, test, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import {
  ACOES,
  SEM_SESSAO,
  SESSAO_POR_VIDEO,
  SESSAO_PRESENCIAL,
} from '../fixtures/sessoes-da-banca';
import { ampliarPara200PorCento } from '../support/ampliacao';
import { abrirAgenda } from '../support/api-das-sessoes-da-banca';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import { elementosForaDaLargura } from '../support/medicoes-do-dialogo';
import { marcarOpcao } from '../support/opcoes-do-design-system';
import { instalarPreferencia, temaDoProject } from '../support/tema';

async function dialogoDeAlterar(page: Page): Promise<void> {
  await abrirAgenda(page, { sessoes: [{ ...SESSAO_POR_VIDEO, acoes: ACOES }] });
  await page.getByRole('button', { name: 'Alterar' }).click();
  await expect(page.getByRole('dialog', { name: 'Alterar sessão' })).toBeVisible();
}

async function dialogoDeIncluir(page: Page): Promise<void> {
  await abrirAgenda(page, {
    sessoes: [{ ...SESSAO_PRESENCIAL, acoes: ACOES }],
    semSessao: SEM_SESSAO,
  });
  await marcarOpcao(page, page.getByRole('checkbox', { name: 'Marcar 20270000901' }));
  await page.getByRole('button', { name: 'Incluir pessoas' }).click();
  await expect(page.getByRole('dialog', { name: 'Incluir na sessão' })).toBeVisible();
}

test.describe('Alteração das sessões: acessibilidade e largura @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
  });

  for (const [tela, abrir] of [
    ['alterar', dialogoDeAlterar],
    ['incluir', dialogoDeIncluir],
  ] as const) {
    test(`o diálogo de ${tela} não tem violação WCAG 2.1 AA`, async ({ page }) => {
      await abrir(page);

      expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
    });

    test(`o diálogo de ${tela} cabe em 320 px e com ampliação de 200%`, async ({ page }) => {
      await abrir(page);

      await page.setViewportSize({ width: 320, height: 720 });
      expect(await transbordo(page)).toBe(false);
      expect(await elementosForaDaLargura(page.getByRole('dialog'))).toEqual([]);
      await ampliarPara200PorCento(page);
      expect(await transbordo(page)).toBe(false);
      expect(await elementosForaDaLargura(page.getByRole('dialog'))).toEqual([]);
    });
  }
});
