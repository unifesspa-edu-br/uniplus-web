import { expect, test, type Page } from '@playwright/test';
import { assertReflowContract, runAxeWcagAA } from '@uniplus/shared-e2e';
import { SESSAO_POR_VIDEO, URL_DA_AGENDA } from '../fixtures/sessoes-da-banca';
import { ampliarPara200PorCento } from '../support/ampliacao';
import { problema } from '../support/api-da-lista-da-banca';
import { ServidorDasSessoes, abrirAgenda } from '../support/api-das-sessoes-da-banca';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import { instalarPreferencia, temaDoProject } from '../support/tema';

const LARGURA_MINIMA = { width: 320, height: 720 };

type Abrir = (page: Page) => Promise<void>;

async function agenda(page: Page): Promise<void> {
  await abrirAgenda(page, { porPagina: 2 });
  await expect(page.getByRole('table')).toBeVisible();
}

async function agendaVazia(page: Page): Promise<void> {
  await abrirAgenda(page, { sessoes: [] });
  await expect(page.getByRole('heading', { name: 'Nenhuma sessão agendada' })).toBeVisible();
}

async function falhaDeLeitura(page: Page): Promise<void> {
  const servidor = new ServidorDasSessoes();
  servidor.recusaDaLista = problema(503, 'uniplus.teste.indisponivel', 'Tente mais tarde.');
  await servidor.instalar(page);
  await page.goto(URL_DA_AGENDA);
  await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
}

async function semPermissao(page: Page): Promise<void> {
  const servidor = new ServidorDasSessoes();
  servidor.recusaDaLista = problema(403, 'uniplus.teste.sem_permissao', 'Sem permissão.');
  await servidor.instalar(page);
  await page.goto(URL_DA_AGENDA);
  await expect(page.getByRole('heading', { name: 'Acesso negado' })).toBeVisible();
}

const TELAS: readonly (readonly [string, Abrir])[] = [
  ['a agenda', agenda],
  ['a agenda vazia', agendaVazia],
  ['a falha de leitura', falhaDeLeitura],
  ['a recusa por falta de permissão', semPermissao],
];

test.describe('Sessões da banca: acessibilidade e largura @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
  });

  test('identifica a sessão marcada pelo Uni+ em 320 px sem violação de acessibilidade', async ({
    page,
  }) => {
    await page.setViewportSize(LARGURA_MINIMA);
    await abrirAgenda(page, { sessoes: [{ ...SESSAO_POR_VIDEO, marcadaPeloSistema: true }] });

    await expect(page.getByText('Marcada pelo Uni+', { exact: true })).toBeVisible();
    expect(await transbordo(page)).toBe(false);
    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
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

  test('a agenda cumpre o contrato de redistribuição do conteúdo', async ({ page }) => {
    await page.setViewportSize(LARGURA_MINIMA);
    await agenda(page);

    expect(await transbordo(page)).toBe(false);
    await assertReflowContract(page);
  });
});
