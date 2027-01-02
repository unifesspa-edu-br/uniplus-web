import { expect, test, type Page } from '@playwright/test';
import { assertReflowContract, runAxeWcagAA } from '@uniplus/shared-e2e';
import { cadastroComReenvio, cadastroDisponivel } from '../fixtures/pre-analise-da-banca';
import { ampliarPara200PorCento } from '../support/ampliacao';
import { ServidorDaPreAnalise } from '../support/api-da-pre-analise';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import {
  abrirAtribuicaoNaPreAnalise,
  abrirDialogo,
  dialogo,
} from '../support/tela-da-atribuicao-na-banca';
import {
  abrirCadastro,
  abrirLista,
  botaoDeConcluir,
  botaoDeGravarPedido,
  botaoDeReenvio,
  confirmacaoDaConclusao,
  dialogoDoReenvio,
  marcarTudo,
  pedirReenvio,
} from '../support/tela-da-pre-analise';
import { instalarPreferencia, temaDoProject } from '../support/tema';

const LARGURA_MINIMA = { width: 320, height: 720 };

type Abrir = (page: Page) => Promise<void>;

async function lista(page: Page): Promise<void> {
  const cadastros = [cadastroComReenvio(), cadastroDisponivel()];
  await abrirLista(page, { cadastros, limite: 1 });
  await expect(page.getByRole('table')).toBeVisible();
}

async function cadastroAberto(page: Page): Promise<void> {
  await abrirCadastro(page);
}

async function cadastroConcluidoComReenvio(page: Page): Promise<void> {
  const cadastros = [cadastroComReenvio()];
  await abrirCadastro(page, new ServidorDaPreAnalise({ cadastros }));
}

async function cadastroComPedido(page: Page): Promise<void> {
  await abrirCadastro(page);
  await pedirReenvio(page, 'Contracheque', 'O arquivo está ilegível.');
}

async function parecerAberto(page: Page): Promise<void> {
  await abrirCadastro(page);
  await page.getByRole('button', { name: 'Escrever parecer preliminar' }).click();
  await expect(page.getByRole('textbox', { name: /Texto do parecer/ })).toBeVisible();
}

async function pedidoSemMotivo(page: Page): Promise<void> {
  await abrirCadastro(page);
  await botaoDeReenvio(page).click();
  await botaoDeGravarPedido(page).click();
  await expect(
    dialogoDoReenvio(page).getByText('Escolha o motivo do pedido de reenvio.'),
  ).toBeVisible();
}

async function confirmacao(page: Page): Promise<void> {
  await abrirCadastro(page);
  await marcarTudo(page);
  await botaoDeConcluir(page).click();
  await expect(confirmacaoDaConclusao(page)).toBeVisible();
}

async function cadastroSemListaDeConferencia(page: Page): Promise<void> {
  await abrirCadastro(page, new ServidorDaPreAnalise({ itens: [] }));
  await expect(page.getByText('Análise sem lista de conferência.', { exact: true })).toBeVisible();
}

async function atribuicaoDeQuemConduz(page: Page): Promise<void> {
  await abrirAtribuicaoNaPreAnalise(page);
  await abrirDialogo(page, 1, 2);
  await expect(dialogo(page).getByRole('combobox', { name: /Pessoa que vai/ })).toBeVisible();
}

const TELAS: readonly (readonly [string, Abrir])[] = [
  ['a lista de cadastros', lista],
  ['o cadastro aberto', cadastroAberto],
  ['o cadastro concluído com reenvio', cadastroConcluidoComReenvio],
  ['o cadastro com pedido gravado', cadastroComPedido],
  ['o parecer preliminar aberto', parecerAberto],
  ['o pedido de reenvio sem o motivo', pedidoSemMotivo],
  ['a confirmação da conclusão', confirmacao],
  ['o cadastro sem lista de conferência', cadastroSemListaDeConferencia],
  ['a atribuição por quem conduz a banca', atribuicaoDeQuemConduz],
];

test.describe('Pré-análise da banca: acessibilidade e largura @ds', () => {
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

    expect(await transbordo(page)).toBe(false);
    await assertReflowContract(page);
  });
});
