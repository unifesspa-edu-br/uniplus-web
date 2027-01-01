import { expect, test, type Page } from '@playwright/test';
import { assertReflowContract, runAxeWcagAA } from '@uniplus/shared-e2e';
import { ampliarPara200PorCento } from '../support/ampliacao';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import {
  REEXAME_CONCLUIDO,
  abrirListaComReexame,
  abrirPaginaDoReexame,
  botaoDeConcluir,
  esperarDocumentos,
} from '../support/tela-do-reexame-de-recurso';
import { instalarPreferencia, temaDoProject } from '../support/tema';

const LARGURA_MINIMA = { width: 320, height: 720 };

type Abrir = (page: Page) => Promise<void>;

async function lista(page: Page): Promise<void> {
  await abrirListaComReexame(page);
}

async function pendente(page: Page): Promise<void> {
  await abrirPaginaDoReexame(page);
  await esperarDocumentos(page);
}

async function comErros(page: Page): Promise<void> {
  await pendente(page);
  await botaoDeConcluir(page).click();
  await expect(page.getByText('Decida se o documento').first()).toBeVisible();
}

async function aguardando(page: Page): Promise<void> {
  await abrirPaginaDoReexame(page, { estado: 'aguardando' });
  await expect(page.getByText('Aguardando a verificação de segurança:')).toBeVisible();
}

async function concluido(page: Page): Promise<void> {
  await abrirPaginaDoReexame(page, { estado: 'concluido' });
  await expect(page.getByText(REEXAME_CONCLUIDO)).toBeVisible();
}

async function retirado(page: Page): Promise<void> {
  await abrirPaginaDoReexame(page, { indisponivel: true });
  await expect(page.getByText('Este reexame não está disponível para você.')).toBeVisible();
}

const TELAS: readonly (readonly [string, Abrir])[] = [
  ['a lista com o reexame', lista],
  ['o reexame pendente', pendente],
  ['o reexame com erros', comErros],
  ['o reexame aguardando a verificação', aguardando],
  ['o reexame concluído', concluido],
  ['o reexame retirado', retirado],
];

test.describe('Reexame de recurso: acessibilidade e largura @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
  });

  for (const [tela, abrir] of TELAS) {
    test(`${tela}: sem violação WCAG 2.1 AA e sem rolagem horizontal`, async ({ page }) => {
      await abrir(page);

      expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
      expect(await transbordo(page)).toBe(false);
    });

    test(`${tela}: cabe em 320 px e com ampliação de 200%`, async ({ page }) => {
      await abrir(page);

      await page.setViewportSize(LARGURA_MINIMA);
      expect(await transbordo(page)).toBe(false);
      await ampliarPara200PorCento(page);
      expect(await transbordo(page)).toBe(false);
    });
  }

  test('o reexame pendente cumpre o contrato de redistribuição do conteúdo', async ({ page }) => {
    await page.setViewportSize(LARGURA_MINIMA);
    await pendente(page);

    await assertReflowContract(page);
    await expect(botaoDeConcluir(page)).toBeVisible();
  });
});
