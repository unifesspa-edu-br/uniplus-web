import { expect, test, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { ampliarPara200PorCento } from '../support/ampliacao';
import { problema } from '../support/api-da-lista-da-banca';
import {
  BANCA,
  FASE,
  RECURSO,
  ServidorDosRecursosSemBanca,
  abrirRecursos,
} from '../support/api-dos-recursos-sem-banca';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import { instalarPreferencia, temaDoProject } from '../support/tema';

type Abrir = (page: Page) => Promise<unknown>;

async function lista(page: Page): Promise<void> {
  await abrirRecursos(page);
  await expect(page.getByRole('table')).toBeVisible();
}

async function listaVazia(page: Page): Promise<void> {
  const servidor = new ServidorDosRecursosSemBanca();
  servidor.recursosPorFase[FASE] = [];
  await abrirRecursos(page, servidor);
  await expect(page.getByText('Nenhum recurso aguarda banca.').first()).toBeVisible();
}

async function semBancaApta(page: Page): Promise<void> {
  const servidor = await abrirRecursos(page);
  const codigo = 'uniplus.selecao.recurso.sem_banca_apta';
  servidor.recusaDoEnvio = problema(422, codigo, 'Nenhuma banca pode julgar o recurso.');
  await page.getByRole('button', { name: /^Encaminhar o recurso/ }).click();
  await expect(page.getByText('O recurso continua recebido.')).toBeVisible();
}

async function escolhaDaBanca(page: Page): Promise<void> {
  const servidor = new ServidorDosRecursosSemBanca();
  servidor.recursosPorFase[FASE] = [
    {
      ...RECURSO,
      acoes: ['INDICAR_BANCA'],
      bancas: [{ bancaId: BANCA, nome: 'Banca de teste', numero: 1, podeReceber: true }],
    },
  ];
  await abrirRecursos(page, servidor);
  await page.getByRole('button', { name: /^Indicar banca para o recurso/ }).click();
  await expect(page.getByRole('radio', { name: 'Banca de teste' })).toBeVisible();
}

const TELAS: readonly (readonly [string, Abrir])[] = [
  ['a lista', lista],
  ['a lista vazia', listaVazia],
  ['a recusa sem banca apta', semBancaApta],
  ['a escolha da banca', escolhaDaBanca],
];

test.describe('Recursos que aguardam banca: acessibilidade e largura @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
  });

  for (const [tela, abrir] of TELAS) {
    test(`${tela}: sem violação WCAG 2.1 AA e sem rolagem horizontal`, async ({ page }) => {
      await abrir(page);

      expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
      expect(await transbordo(page)).toBe(false);
    });
  }

  test('a escolha da banca funciona com ampliação de 200%', async ({ page }) => {
    await ampliarPara200PorCento(page);
    await escolhaDaBanca(page);
    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
    expect(await transbordo(page)).toBe(false);
    await page.getByRole('radio', { name: 'Banca de teste' }).check();
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByRole('button', { name: 'Confirmar indicação' })).toBeVisible();
  });
});
