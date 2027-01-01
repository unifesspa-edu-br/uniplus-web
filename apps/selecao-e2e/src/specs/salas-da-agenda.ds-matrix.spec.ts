import { expect, test, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { ampliarPara200PorCento } from '../support/ampliacao';
import {
  abrirOCadastro,
  botaoDoPainel,
  janela,
  painelDasBancas,
} from '../support/api-do-cadastro-das-bancas';
import { abrirAgenda } from '../support/api-das-sessoes-da-banca';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import { elementosForaDaLargura } from '../support/medicoes-do-dialogo';
import { abrirDialogoComRecusas, SESSOES_COM_SALAS } from '../support/salas-da-agenda';
import { instalarPreferencia, temaDoProject } from '../support/tema';

async function agenda(page: Page): Promise<void> {
  await abrirAgenda(page, { sessoes: SESSOES_COM_SALAS });
  await expect(page.getByRole('table')).toContainText('falta o e-mail da Unifesspa');
}

async function parametros(page: Page): Promise<void> {
  await abrirOCadastro(page);
  await botaoDoPainel(page, /^Informar os dados da entrevista/).click();
  await expect(janela(page, /^Dados da entrevista/).getByLabel('Gravar a discussão')).toBeVisible();
}

async function painel(page: Page): Promise<void> {
  await abrirOCadastro(page);
  await expect(painelDasBancas(page)).toContainText('Discussão gravada');
}

const TELAS = [
  ['agenda com as situações das salas', agenda],
  ['diálogo com as duas recusas', abrirDialogoComRecusas],
  ['parâmetros da entrevista', parametros],
  ['painel da entrevista', painel],
] as const;

test.describe('Salas e gravação da discussão: acessibilidade @ds', () => {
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

  test('o diálogo de links cabe em 320 px e com ampliação de 200%', async ({ page }) => {
    await abrirDialogoComRecusas(page);
    await page.setViewportSize({ width: 320, height: 720 });
    expect(await transbordo(page)).toBe(false);
    expect(await elementosForaDaLargura(page.getByRole('dialog'))).toEqual([]);
    await ampliarPara200PorCento(page);
    expect(await transbordo(page)).toBe(false);
    expect(await elementosForaDaLargura(page.getByRole('dialog'))).toEqual([]);
  });
});
