import { expect, test, type Page } from '@playwright/test';
import { assertReflowContract, runAxeWcagAA } from '@uniplus/shared-e2e';
import { CHAMADA_1, URL_DA_LISTA, cadastrosVariados } from '../fixtures/lista-da-banca';
import { ampliarPara200PorCento } from '../support/ampliacao';
import { ServidorDaListaDaBanca, problema } from '../support/api-da-lista-da-banca';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import { abrirListaDaBanca, botaoDeAssumir, buscar } from '../support/tela-da-lista-da-banca';
import { instalarPreferencia, temaDoProject } from '../support/tema';

const LARGURA_MINIMA = { width: 320, height: 720 };

type Abrir = (page: Page) => Promise<void>;

async function lista(page: Page): Promise<void> {
  const chamadas = [{ ...CHAMADA_1, limite: 1 }];
  await abrirListaDaBanca(page, { cadastros: cadastrosVariados(), chamadas });
  await expect(page.getByRole('table')).toBeVisible();
}

async function listaVazia(page: Page): Promise<void> {
  await abrirListaDaBanca(page, { cadastros: [] });
  await expect(page.getByRole('heading', { name: 'Nenhum cadastro nesta banca' })).toBeVisible();
}

async function buscaComResultado(page: Page): Promise<void> {
  await abrirListaDaBanca(page, { cadastros: cadastrosVariados() });
  await buscar(page, 'Pessoa');
  await expect(page.getByText('3 cadastros encontrados.')).toBeVisible();
}

async function buscaSemResultado(page: Page): Promise<void> {
  await abrirListaDaBanca(page);
  await buscar(page, 'Zanetti');
  await expect(page.getByRole('heading', { name: 'Ninguém foi encontrado' })).toBeVisible();
}

async function termoCurto(page: Page): Promise<void> {
  await abrirListaDaBanca(page);
  await buscar(page, 'ab');
  await expect(page.getByText('Digite ao menos 3 caracteres.')).toBeVisible();
}

async function recusaAoAssumir(page: Page): Promise<void> {
  const servidor = await abrirListaDaBanca(page);
  const codigo = 'uniplus.selecao.avaliacao.limite_atingido';
  servidor.recusaDoEnvio = problema(422, codigo, 'Limite de cadastros atingido.');
  await botaoDeAssumir(page).click();
  await expect(page.getByText('Limite de cadastros atingido.')).toBeVisible();
}

async function falhaDeLeitura(page: Page): Promise<void> {
  const servidor = new ServidorDaListaDaBanca();
  servidor.listaIndisponivel = true;
  await servidor.instalar(page);
  await page.goto(URL_DA_LISTA);
  await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
}

const TELAS: readonly (readonly [string, Abrir])[] = [
  ['a lista de cadastros', lista],
  ['a lista vazia', listaVazia],
  ['a busca com resultado', buscaComResultado],
  ['a busca sem resultado', buscaSemResultado],
  ['o termo curto na busca', termoCurto],
  ['a recusa ao assumir', recusaAoAssumir],
  ['a falha de leitura', falhaDeLeitura],
];

test.describe('Lista da banca de análise: acessibilidade e largura @ds', () => {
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

  test('a lista cumpre o contrato de redistribuição do conteúdo', async ({ page }) => {
    await page.setViewportSize(LARGURA_MINIMA);
    await lista(page);

    expect(await transbordo(page)).toBe(false);
    await assertReflowContract(page);
  });
});
