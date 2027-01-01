import { expect, test, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { ampliarPara200PorCento } from '../support/ampliacao';
import { prepararFaltas } from '../support/api-da-presenca';
import { marcarOpcao } from '../support/opcoes-do-design-system';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import { elementosForaDaLargura } from '../support/medicoes-do-dialogo';
import { instalarPreferencia, temaDoProject } from '../support/tema';

async function indisponivel(page: Page): Promise<void> {
  await prepararFaltas(page);
  const botao = page.getByRole('button', { name: 'Registrar falta das pessoas marcadas' });
  await expect(botao).toHaveAttribute('aria-disabled', 'true');
  await expect(page.getByText('Marque as pessoas que faltaram.')).toBeVisible();
}

async function dialogoAberto(page: Page): Promise<void> {
  await prepararFaltas(page);
  await marcarOpcao(page, page.getByRole('checkbox', { name: /Marcar 20270000123/ }));
  await marcarOpcao(page, page.getByRole('checkbox', { name: /Marcar 20270000789/ }));
  await page.getByRole('button', { name: 'Registrar falta das pessoas marcadas' }).click();
  await expect(page.getByRole('dialog', { name: 'Registrar falta' })).toBeVisible();
}

async function dialogoComRecusas(page: Page): Promise<void> {
  const api = await prepararFaltas(page);
  api.status = 422;
  api.recusa = {
    status: 422,
    title: 'Recusado.',
    code: 'uniplus.teste.recusa',
    errors: [
      {
        field: 'sessoes[1].registros[0].participacaoId',
        code: 'teste',
        message: 'Pessoa recusada.',
      },
      { field: 'sessoes[0].registros[0].motivoId', code: 'teste', message: 'Motivo recusado.' },
    ],
  };
  await marcarOpcao(page, page.getByRole('checkbox', { name: /Marcar 20270000123/ }));
  await marcarOpcao(page, page.getByRole('checkbox', { name: /Marcar 20270000789/ }));
  await page.getByRole('button', { name: 'Registrar falta das pessoas marcadas' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Registrar falta' });
  await dialogo.getByLabel('Motivo da falta').selectOption('m1');
  await dialogo.getByRole('button', { name: 'Registrar 2 faltas' }).click();
  await expect(dialogo.getByText('Pessoa recusada.')).toBeVisible();
  await expect(dialogo.getByText('Motivo recusado.')).toBeVisible();
}

const TELAS = [
  ['botão indisponível com motivo', indisponivel],
  ['diálogo aberto', dialogoAberto],
  ['diálogo com recusas', dialogoComRecusas],
] as const;

test.describe('Faltas das pessoas marcadas: acessibilidade @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
  });

  for (const [nome, abrir] of TELAS) {
    test(`${nome}: axe, 320 px e ampliação de 200%`, async ({ page }) => {
      await abrir(page);
      expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
      await page.setViewportSize({ width: 320, height: 720 });
      expect(await transbordo(page)).toBe(false);
      await ampliarPara200PorCento(page);
      expect(await transbordo(page)).toBe(false);
    });
  }

  for (const [nome, abrir] of [
    ['aberto', dialogoAberto],
    ['com recusas', dialogoComRecusas],
  ] as const) {
    test(`diálogo ${nome}: cabe em 320 px e com ampliação de 200%`, async ({ page }) => {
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
