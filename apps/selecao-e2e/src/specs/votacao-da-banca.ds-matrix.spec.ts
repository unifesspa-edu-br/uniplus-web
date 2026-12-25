import { expect, test, type Page } from '@playwright/test';
import { assertReflowContract, runAxeWcagAA } from '@uniplus/shared-e2e';
import {
  PARECER_DA_VOTACAO,
  cadastroEmVotacao,
  votacaoApurada,
} from '../fixtures/votacao-da-banca';
import { ampliarPara200PorCento } from '../support/ampliacao';
import { ServidorDaVotacao } from '../support/api-da-votacao';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import { instalarPreferencia, temaDoProject } from '../support/tema';
import {
  abrirListaDaVotacao,
  abrirParecerComFotos,
  abrirVotacao,
  botaoDeEncerrar,
  confirmacaoDoEncerramento,
  formularioDoParecer,
  preencherVoto,
} from '../support/tela-da-votacao';

const LARGURA_MINIMA = { width: 320, height: 720 };

type Abrir = (page: Page) => Promise<void>;

async function lista(page: Page): Promise<void> {
  await abrirListaDaVotacao(page);
}

async function cadastroParaVotar(page: Page): Promise<void> {
  await abrirVotacao(page);
}

async function votoComProblemas(page: Page): Promise<void> {
  await abrirVotacao(page);
  await page.getByRole('button', { name: 'Registrar voto' }).click();
  await expect(page.getByText('Resolva antes de votar')).toBeVisible();
}

async function confirmacao(page: Page): Promise<void> {
  await abrirVotacao(page, new ServidorDaVotacao({ presidencia: true }));
  await preencherVoto(page, 'Favorável');
  await page.getByRole('button', { name: 'Registrar voto' }).click();
  await botaoDeEncerrar(page).click();
  await expect(confirmacaoDoEncerramento(page)).toBeVisible();
}

async function parecerComProblemas(page: Page): Promise<void> {
  const votacao = votacaoApurada(true);
  await abrirVotacao(page, new ServidorDaVotacao({ presidencia: true, votacao }));
  await page.getByRole('button', { name: 'Registrar parecer' }).click();
  await expect(formularioDoParecer(page)).toContainText('Escreva a justificativa.');
}

async function parecerEmConsulta(page: Page): Promise<void> {
  const cadastro = cadastroEmVotacao({ parecerVigente: PARECER_DA_VOTACAO });
  const votacao = votacaoApurada(true);
  await abrirVotacao(page, new ServidorDaVotacao({ presidencia: true, votacao, cadastro }));
  await expect(page.locator('sel-parecer-registrado')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Observações dos votos' })).toBeVisible();
}

const TELAS: readonly (readonly [string, Abrir])[] = [
  ['a lista de cadastros', lista],
  ['o cadastro aberto para votar', cadastroParaVotar],
  ['o voto com problemas apontados', votoComProblemas],
  ['a confirmação do encerramento', confirmacao],
  ['o parecer final com problemas apontados', parecerComProblemas],
  ['o resultado, as observações e o parecer registrado', parecerEmConsulta],
  ['as fotos ao lado do parecer final', abrirParecerComFotos],
];

test.describe('Votação da banca: acessibilidade e largura @ds', () => {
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
    await cadastroParaVotar(page);

    expect(await transbordo(page)).toBe(false);
    await assertReflowContract(page);
  });
});
