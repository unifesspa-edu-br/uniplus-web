import { expect, test, type Page } from '@playwright/test';
import { assertReflowContract, runAxeWcagAA } from '@uniplus/shared-e2e';
import { ampliarPara200PorCento } from '../support/ampliacao';
import { problema } from '../support/api-da-lista-da-banca';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import {
  abrirComoPresidencia,
  abrirDialogo,
  botaoDeConfirmar,
  dialogo,
  marcarTodos,
  preencher,
} from '../support/tela-da-atribuicao-na-banca';
import { instalarPreferencia, temaDoProject } from '../support/tema';

const LARGURA_MINIMA = { width: 320, height: 720 };

type Abrir = (page: Page) => Promise<void>;

async function marcados(page: Page): Promise<void> {
  await abrirComoPresidencia(page);
  await marcarTodos(page).press('Space');
  await expect(page.getByText('2 cadastros marcados.')).toBeVisible();
}

async function camposRecusados(page: Page): Promise<void> {
  await abrirComoPresidencia(page);
  await abrirDialogo(page, 1, 2);
  await botaoDeConfirmar(page).click();
  await expect(dialogo(page).getByText('Escreva a justificativa.')).toBeVisible();
}

async function recusaDaApi(page: Page): Promise<void> {
  const servidor = await abrirComoPresidencia(page);
  const codigo = 'uniplus.selecao.avaliacao.destino_indisponivel';
  servidor.recusaDoEnvio = problema(422, codigo, 'A pessoa escolhida não está em exercício.');
  await abrirDialogo(page, 1);
  await preencher(page, 'Divisão do trabalho.');
  await botaoDeConfirmar(page).click();
  await expect(dialogo(page).getByText('Não foi possível concluir')).toBeVisible();
}

const TELAS: readonly (readonly [string, Abrir])[] = [
  ['a lista com cadastros marcados', marcados],
  ['o diálogo com os campos recusados', camposRecusados],
  ['o diálogo com a recusa da API', recusaDaApi],
];

test.describe('Atribuição na banca de análise: acessibilidade e largura @ds', () => {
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

  test('a lista com marcação cumpre o contrato de redistribuição', async ({ page }) => {
    await page.setViewportSize(LARGURA_MINIMA);
    await marcados(page);

    expect(await transbordo(page)).toBe(false);
    await assertReflowContract(page);
  });
});
