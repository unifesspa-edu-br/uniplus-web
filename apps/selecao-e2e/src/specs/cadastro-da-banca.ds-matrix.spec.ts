import { expect, test, type Page } from '@playwright/test';
import { assertReflowContract, runAxeWcagAA } from '@uniplus/shared-e2e';
import { cadastroAberto } from '../fixtures/cadastro-da-banca';
import { semOsCampos } from '../fixtures/lista-da-banca';
import { ampliarPara200PorCento } from '../support/ampliacao';
import { problema } from '../support/api-da-lista-da-banca';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import { abrirCadastroDaBanca, botaoDoArquivo } from '../support/tela-do-cadastro-da-banca';
import { instalarPreferencia, temaDoProject } from '../support/tema';

const LARGURA_MINIMA = { width: 320, height: 720 };

type Abrir = (page: Page) => Promise<void>;

async function aberto(page: Page): Promise<void> {
  await abrirCadastroDaBanca(page);
}

async function semDocumentosNemDados(page: Page): Promise<void> {
  const cadastro = semOsCampos(cadastroAberto(), 'itens', 'dadosDeclarados');
  await abrirCadastroDaBanca(page, { cadastro });
}

async function arquivoRecusado(page: Page): Promise<void> {
  const servidor = await abrirCadastroDaBanca(page);
  const codigo = 'uniplus.autorizacao.registro_de_acesso.falha_ao_gravar';
  servidor.recusaDoArquivo = problema(500, codigo, 'Falha ao registrar.');
  await botaoDoArquivo(page, 'Abrir').click();
  await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
}

const TELAS: readonly (readonly [string, Abrir])[] = [
  ['o cadastro aberto', aberto],
  ['o cadastro sem documentos nem dados', semDocumentosNemDados],
  ['a recusa de um arquivo', arquivoRecusado],
];

test.describe('Cadastro da banca de análise: acessibilidade e largura @ds', () => {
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

  test('o cadastro aberto cumpre o contrato de redistribuição do conteúdo', async ({ page }) => {
    await page.setViewportSize(LARGURA_MINIMA);
    await aberto(page);

    expect(await transbordo(page)).toBe(false);
    await assertReflowContract(page);
  });
});
