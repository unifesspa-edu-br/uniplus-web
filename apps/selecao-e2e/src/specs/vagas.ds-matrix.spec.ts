import { expect, test, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import type { AxeResults } from 'axe-core';
import { elementosForaDoCartao } from '../support/limites-do-cartao';
import { blocosColados } from '../support/ritmo-vertical';
import { medirTransbordoHorizontal } from '../support/rolagem-do-editor';
import { abrirVagas } from '../support/api-das-vagas';
import { MODALIDADES_DA_MEDICINA } from '../fixtures/medicina/catalogos-da-medicina';

/**
 * Matriz do Uni+ DS para o passo Vagas, com dez modalidades, em rascunho e consulta.
 *
 * O login usa o Keycloak local preparado; o processo e os catálogos são servidos
 * por rota, e toda outra consulta de catálogo responde vazia.
 */
test.describe('Vagas — matriz DS @ds', () => {
  for (const status of ['rascunho', 'publicado'] as const) {
    test.describe(`processo em ${status}`, () => {
      test.beforeEach(async ({ page }, testInfo) => {
        await abrirVagas(page, testInfo, { status });
      });

      test('mostra as regras fechadas, a ordem e o quadro sem edição', async ({ page }) => {
        const grupo = page.getByRole('group', { name: 'Preenchimento das vagas' });
        await expect(grupo.getByText('Regra de ocupação das vagas')).toBeVisible();
        await expect(grupo.getByText('OCUPACAO_MEDICINA — versão 1')).toBeVisible();
        await expect(grupo.getByText('Regra do quadro de remanejamento')).toBeVisible();
        await expect(grupo.getByText('QUADRO_MEDICINA — versão 1')).toBeVisible();
        await conferirOrdemEQuadro(page);
        await expect(grupo.locator('input, select, textarea, button')).toHaveCount(0);
        await expect(grupo.getByText('Momento do remanejamento')).toHaveCount(0);
      });

      /**
       * A asserção é sobre a coleção inteira. `impact` é severidade do axe, não nível de
       * conformidade: filtrar por ele deixaria passar violação de WCAG 2.1 AA classificada
       * como moderada.
       */
      test('não viola WCAG 2.1 AA', async ({ page }) => {
        const resultado = await runAxeWcagAA(page);

        expect(identificadoresDe(resultado)).toEqual([]);
      });

      /**
       * Com a base legal e as garantias abertas: a garantia é fórmula sem espaço, e é o
       * texto que mais força a largura do cartão.
       */
      test('não transborda horizontalmente, nem com as garantias abertas', async ({ page }) => {
        await abrirGarantias(page);

        const transbordo = await medirTransbordoHorizontal(page);
        expect(transbordo.documento).toBeLessThanOrEqual(1);
        expect(transbordo.areaDeTrabalho).toBeLessThanOrEqual(1);
        expect(await elementosForaDoCartao(page)).toEqual([]);
      });

      test('separa título, alerta e dica do bloco vizinho', async ({ page }) => {
        expect(await blocosColados(page)).toEqual([]);
      });
    });
  }

  test.describe('quadro de vagas', () => {
    test.beforeEach(async ({ page }, testInfo) => {
      await abrirVagas(page, testInfo);
    });

    /** Os totais fecham a pilha de cartões das ofertas, com a mesma largura e o mesmo recuo. */
    test('alinha os totais aos cartões das ofertas', async ({ page }) => {
      const oferta = await page.locator('.vagas-table tbody tr').first().boundingBox();
      const totais = await page.locator('.vagas-table tfoot tr').boundingBox();
      const rotuloDaOferta = await page.locator('.vagas-table tbody td').first().boundingBox();
      const rotuloDosTotais = await page.locator('.vagas-table tfoot td').first().boundingBox();

      expect(oferta).not.toBeNull();
      expect(totais).not.toBeNull();
      expect(Math.abs(Number(totais?.x) - Number(oferta?.x))).toBeLessThanOrEqual(1);
      expect(Math.abs(Number(totais?.width) - Number(oferta?.width))).toBeLessThanOrEqual(1);
      expect(Math.abs(Number(rotuloDosTotais?.x) - Number(rotuloDaOferta?.x))).toBeLessThanOrEqual(
        1,
      );
    });
  });

  /**
   * Em consulta o passo lê o que o processo gravou e não espera pelos catálogos. Com eles em
   * falha, a leitura diz o que falta (nome da oferta, descrição da modalidade) e não oferece
   * nova tentativa: o botão e o alerta de erro são de quem edita.
   */
  test.describe('consulta com o catálogo em falha', () => {
    test.beforeEach(async ({ page }, testInfo) => {
      await abrirVagas(page, testInfo, { catalogos: 'falha' });
    });

    test('lê o gravado e diz o que não leu, sem controle de edição', async ({ page }) => {
      await expect(
        page
          .locator('.wiz-content')
          .getByText(/Os catálogos de ofertas, modalidades e regras não foram lidos/),
      ).toBeVisible();
      await expect(
        page.locator('.wiz-content').getByText('Oferta sem nome: catálogo não foi lido').first(),
      ).toBeVisible();
      await expect(page.locator('.wiz-content').getByText('Oferta fora do catálogo')).toHaveCount(
        0,
      );

      const controles = await page
        .locator('.wiz-content')
        .locator('input, select, textarea, button')
        .evaluateAll((elementos) =>
          elementos
            .filter((elemento) => elemento.checkVisibility())
            .map((elemento) => elemento.textContent?.trim() ?? elemento.tagName),
        );
      // Em consulta, a única ação é repetir a leitura que falhou; nada de edição.
      expect(controles).toEqual(['Tentar novamente']);
    });

    test('não viola WCAG 2.1 AA', async ({ page }) => {
      expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
    });

    test('não transborda na horizontal e separa título, alerta e dica do bloco vizinho', async ({
      page,
    }) => {
      const transbordo = await medirTransbordoHorizontal(page);

      expect(transbordo.documento).toBeLessThanOrEqual(1);
      expect(transbordo.areaDeTrabalho).toBeLessThanOrEqual(1);
      expect(await blocosColados(page)).toEqual([]);
    });
  });
});

async function conferirOrdemEQuadro(page: Page): Promise<void> {
  const grupo = page.getByRole('group', { name: 'Preenchimento das vagas' });
  const ordem = grupo.locator('sel-ordem-de-ocupacao > ol > li');
  await expect(ordem).toHaveCount(10);
  for (const [indice, modalidade] of MODALIDADES_DA_MEDICINA.entries()) {
    await expect(ordem.nth(indice)).toContainText(modalidade.codigo);
  }
  const quadro = grupo.getByRole('table', { name: 'Quadro de remanejamento' });
  await expect(quadro.locator('tbody tr')).toHaveCount(10);
  await expect(quadro.locator('tbody tr').first()).toContainText('Sem destino');
  await expect(quadro.locator('tbody tr').nth(1)).toContainText('AC');
}

async function abrirGarantias(page: Page): Promise<void> {
  await page.locator('.wiz-content details').evaluateAll((detalhes) => {
    for (const detalhe of detalhes) {
      (detalhe as HTMLDetailsElement).open = true;
    }
  });
}

/** Falhar por id diz qual regra caiu; a coleção crua não. */
function identificadoresDe(resultado: AxeResults): string[] {
  return resultado.violations.map((violacao) => violacao.id);
}
