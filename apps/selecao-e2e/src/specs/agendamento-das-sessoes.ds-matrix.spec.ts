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
import { marcarOpcao } from '../support/opcoes-do-design-system';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import { elementosForaDaLargura } from '../support/medicoes-do-dialogo';
import { instalarPreferencia, temaDoProject } from '../support/tema';

const COM_ACOES = {
  sessoes: [
    { ...SESSAO_PRESENCIAL, acoes: ACOES },
    {
      ...SESSAO_POR_VIDEO,
      acoes: {
        ...ACOES,
        incluirParticipantes: {
          permitida: false,
          motivo: 'Esta sala já é de outra pessoa e não recebe mais ninguém nesta chamada.',
        },
      },
    },
  ],
  semSessao: SEM_SESSAO,
};

async function listas(page: Page): Promise<void> {
  await abrirAgenda(page, COM_ACOES);
  await expect(page.getByRole('table')).toHaveCount(2);
}

async function dialogoDeAgendar(page: Page): Promise<void> {
  await listas(page);
  await marcarOpcao(page, page.getByRole('checkbox', { name: 'Marcar 20270000901' }));
  await page.getByRole('button', { name: 'Agendar sessão' }).click();
  await expect(page.getByRole('dialog', { name: 'Agendar sessão' })).toBeVisible();
}

test.describe('Agendamento das sessões: acessibilidade e largura @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
  });

  for (const [tela, abrir] of [
    ['as listas de quem agenda', listas],
    ['o diálogo de agendar', dialogoDeAgendar],
  ] as const) {
    test(`${tela}: sem violação WCAG 2.1 AA`, async ({ page }) => {
      await abrir(page);

      expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
    });

    test(`${tela}: cabe em 320 px e com ampliação de 200%`, async ({ page }) => {
      await abrir(page);

      await page.setViewportSize({ width: 320, height: 720 });
      expect(await transbordo(page)).toBe(false);
      await ampliarPara200PorCento(page);
      expect(await transbordo(page)).toBe(false);
    });
  }

  test('o diálogo de agendar cabe em 320 px e com ampliação de 200%', async ({ page }) => {
    await dialogoDeAgendar(page);
    await page.setViewportSize({ width: 320, height: 720 });
    expect(await transbordo(page)).toBe(false);
    expect(await elementosForaDaLargura(page.getByRole('dialog'))).toEqual([]);
    await ampliarPara200PorCento(page);
    expect(await transbordo(page)).toBe(false);
    expect(await elementosForaDaLargura(page.getByRole('dialog'))).toEqual([]);
  });
});
