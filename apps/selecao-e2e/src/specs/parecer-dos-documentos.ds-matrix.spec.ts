import { expect, test, type Page } from '@playwright/test';
import { assertReflowContract, runAxeWcagAA } from '@uniplus/shared-e2e';
import {
  CONTRACHEQUE,
  cadastroConcluidoDeOutraPessoa,
  cadastroDisponivel,
} from '../fixtures/parecer-dos-documentos';
import { ampliarPara200PorCento } from '../support/ampliacao';
import { ServidorDoParecer } from '../support/api-do-parecer-dos-documentos';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import {
  abrirCadastro,
  abrirLista,
  aceitarTudo,
  botaoDeRegistrar,
  recusarDocumento,
} from '../support/tela-do-parecer-dos-documentos';
import { instalarPreferencia, temaDoProject } from '../support/tema';

const LARGURA_MINIMA = { width: 320, height: 720 };

type Abrir = (page: Page) => Promise<void>;

async function lista(page: Page): Promise<void> {
  await abrirLista(page, { cadastros: [cadastroDisponivel()] });
  await expect(page.getByRole('table')).toBeVisible();
}

async function cadastroAberto(page: Page): Promise<void> {
  await abrirCadastro(page);
}

async function documentoNaoAceitoComRecusas(page: Page): Promise<void> {
  await abrirCadastro(page);
  await recusarDocumento(page, CONTRACHEQUE);
  await botaoDeRegistrar(page).click();
  await expect(page.getByText('Decida se o documento').first()).toBeVisible();
}

async function aceiteDeTodos(page: Page): Promise<void> {
  await abrirCadastro(page);
  await aceitarTudo(page);
  await expect(page.getByRole('combobox', { name: 'Motivo favorável' })).toBeVisible();
}

async function datasDoDocumentoAceito(page: Page): Promise<void> {
  await abrirCadastro(page, new ServidorDoParecer({ contrachequeComDatas: true }));
  await aceitarTudo(page);
  await botaoDeRegistrar(page).click();
  await expect(page.getByText('Informe a data de vencimento do documento.')).toBeVisible();
}

async function parecerRegistrado(page: Page): Promise<void> {
  const cadastros = [cadastroConcluidoDeOutraPessoa()];
  await abrirCadastro(page, new ServidorDoParecer({ cadastros, podeConduzir: true }));
}

async function parecerSemListaDeConferencia(page: Page): Promise<void> {
  await abrirCadastro(page, new ServidorDoParecer({ itensDeConferencia: [] }));
  await expect(page.getByText('Análise sem lista de conferência.', { exact: true })).toBeVisible();
}

const TELAS: readonly (readonly [string, Abrir])[] = [
  ['a lista de cadastros', lista],
  ['o cadastro aberto', cadastroAberto],
  ['o documento não aceito com recusas', documentoNaoAceitoComRecusas],
  ['o aceite de todos os documentos', aceiteDeTodos],
  ['as datas do documento aceito', datasDoDocumentoAceito],
  ['o parecer registrado', parecerRegistrado],
  ['o parecer sem lista de conferência', parecerSemListaDeConferencia],
];

test.describe('Análise documental: acessibilidade e largura @ds', () => {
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
    await cadastroAberto(page);

    await assertReflowContract(page);
    await expect(botaoDeRegistrar(page)).toBeVisible();
  });
});
