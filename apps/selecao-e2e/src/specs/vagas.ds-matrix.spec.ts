import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import type { AxeResults } from 'axe-core';
import { elementosForaDoCartao } from '../support/limites-do-cartao';
import { blocosColados } from '../support/ritmo-vertical';
import { medirTransbordoHorizontal } from '../support/rolagem-do-editor';
import { abrirVagas } from '../support/api-das-vagas';
import { irAoPasso } from '../support/navega-passo';
import { CORS_DE_LEITURA } from '../support/processo-mockado';
import { responder } from '../support/responder';
import { MODALIDADES_DA_MEDICINA } from '../fixtures/medicina/catalogos-da-medicina';
import { PROCESSO_DA_MEDICINA } from '../fixtures/vagas-da-medicina';

/**
 * Matriz do Uni+ DS para o passo Vagas, com dez modalidades, em rascunho e consulta.
 *
 * O login usa o Keycloak local preparado; o processo e os catálogos são servidos
 * por rota, e toda outra consulta de catálogo responde vazia.
 */
/** A marca some se a página for recarregada: o aviso tem de mudar sem isso. */
async function marcarAPaginaAberta(page: Page): Promise<void> {
  await page.evaluate(() => Object.assign(window, { paginaAberta: true }));
}

function paginaContinuaAberta(page: Page): Promise<boolean> {
  return page.evaluate(() => 'paginaAberta' in window);
}

test.describe('Vagas — matriz DS @ds', () => {
  for (const status of ['rascunho', 'publicado'] as const) {
    test.describe(`processo em ${status}`, () => {
      test.beforeEach(async ({ page }, testInfo) => {
        await abrirVagas(page, testInfo, { status, semRegraDoMomento: true });
      });

      test('mostra as regras fechadas, a ordem e o quadro sem edição', async ({ page }) => {
        const grupo = page.getByRole('group', { name: 'Preenchimento das vagas' });
        await expect(grupo.getByText('Regra de ocupação das vagas')).toBeVisible();
        await expect(grupo.getByText('OCUPACAO_MEDICINA — versão 1')).toBeVisible();
        await expect(grupo.getByText('Regra do quadro de remanejamento')).toBeVisible();
        await expect(grupo.getByText('QUADRO_MEDICINA — versão 1')).toBeVisible();
        await conferirOrdemEQuadro(page);
        await conferirControlesDoMomento(grupo, status);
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

  test('avisa sobre o momento e permite gravar sem escolhê-lo', async ({ page }, info) => {
    await abrirVagas(page, info, { status: 'rascunho', semRegraDoMomento: true });
    const grupo = page.getByRole('radiogroup', { name: /^Momento do remanejamento(?:\s|$)/ });
    await expect(
      grupo.getByText(
        'Escolha a regra do momento do remanejamento. Ela é necessária para publicar.',
      ),
    ).toBeVisible();
    await gravarQuadroPeloDialogo(page);
    await conferirAvisoNaRevisao(page, info);
  });

  test('avisa sobre o momento na Revisão depois da primeira gravação sem a regra', async ({
    page,
  }, info) => {
    await abrirVagas(page, info, { status: 'rascunho', semPreenchimento: true });
    await marcarAPaginaAberta(page);
    await gravarQuadroPeloDialogo(page);
    await irAoPasso(page, 'Revisão e publicação', info);
    expect(await paginaContinuaAberta(page)).toBe(true);

    await expect(
      page.getByRole('status').filter({
        hasText:
          'Escolha a regra do momento do remanejamento. Ela é necessária para publicar. Grave a escolha no passo Vagas.',
      }),
    ).toBeVisible();
  });

  test('não avisa sobre o momento na Revisão depois de gravar com a regra', async ({
    page,
  }, info) => {
    await abrirVagas(page, info, { status: 'rascunho', semRegraDoMomento: true });
    await servirConformidadeDaRevisao(page);
    const grupo = page.getByRole('radiogroup', { name: /^Momento do remanejamento(?:\s|$)/ });
    // O desenho do botão de opção cobre o campo: o clique é no rótulo.
    await marcarAPaginaAberta(page);
    await grupo.locator('label').first().click();
    await expect(grupo.getByRole('radio').first()).toBeChecked();
    await gravarQuadroComARegra(page);
    const pedidosDaRegra: string[] = [];
    page.on('request', (pedido) => {
      if (pedido.url().includes('tipo=REGRA_MOMENTO_REMANEJAMENTO'))
        pedidosDaRegra.push(pedido.url());
    });
    await irAoPasso(page, 'Revisão e publicação', info);
    await expect(page.getByText('Nenhuma pendência estrutural.', { exact: true })).toBeVisible();
    expect(await paginaContinuaAberta(page)).toBe(true);
    expect(pedidosDaRegra).toEqual([]);

    await expect(
      page.getByRole('status').filter({ hasText: 'Grave a escolha no passo Vagas.' }),
    ).toHaveCount(0);
  });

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
      // Em consulta, lê apenas o gravado, sem ações de edição ou releitura.
      expect(controles).toEqual([]);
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

async function servirConformidadeDaRevisao(page: Page): Promise<void> {
  const id = PROCESSO_DA_MEDICINA.id;
  await responder(
    page,
    new RegExp(`/api/selecao/processos-seletivos/${id}/conformidade(\\?.*)?$`),
    { processoSeletivoId: id, itens: [], avisos: [] },
    CORS_DE_LEITURA,
  );
  await responder(
    page,
    new RegExp(`/api/selecao/processos-seletivos/${id}/conformidade-legal(\\?.*)?$`),
    { processoSeletivoId: id, dataReferencia: '2027-01-01', regras: [], avisos: [] },
    CORS_DE_LEITURA,
  );
}

async function gravarQuadroPeloDialogo(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Gravar e avançar' }).click();
  const gravacao = page.waitForResponse(
    (resposta) =>
      resposta.url().endsWith('/preenchimento-das-vagas') && resposta.request().method() === 'PUT',
  );
  const releitura = page.waitForResponse(
    (r) =>
      r.request().method() === 'GET' &&
      /processos-seletivos\/[^/]+$/.test(new URL(r.url()).pathname),
  );
  await page.getByRole('dialog').getByRole('button', { name: 'Gravar quadro de vagas' }).click();
  const resposta = await gravacao;
  expect(resposta.status()).toBe(204);
  expect(resposta.request().postDataJSON()).not.toHaveProperty('regraDoMomentoDoRemanejamento');
  const processo = await (await releitura).json();
  expect(processo.preenchimentoDasVagas.regraDoMomentoDoRemanejamento).toBeNull();
}

async function gravarQuadroComARegra(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Gravar e avançar' }).click();
  const releitura = page.waitForResponse(
    (r) =>
      r.request().method() === 'GET' &&
      /processos-seletivos\/[^/]+$/.test(new URL(r.url()).pathname),
  );
  await page.getByRole('dialog').getByRole('button', { name: 'Gravar quadro de vagas' }).click();
  const processo = await (await releitura).json();
  expect(processo.preenchimentoDasVagas.regraDoMomentoDoRemanejamento).not.toBeNull();
}

async function conferirAvisoNaRevisao(page: Page, info: TestInfo): Promise<void> {
  await irAoPasso(page, 'Revisão e publicação', info);
  await expect(
    page.getByRole('status').filter({
      hasText:
        'Escolha a regra do momento do remanejamento. Ela é necessária para publicar. Grave a escolha no passo Vagas.',
    }),
  ).toBeVisible();
}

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

async function conferirControlesDoMomento(
  grupo: Locator,
  status: 'rascunho' | 'publicado',
): Promise<void> {
  const momento = grupo.getByRole('radiogroup', { name: /^Momento do remanejamento(?:\s|$)/ });
  const controles = grupo.locator('input, select, textarea, button');
  if (status === 'publicado') {
    await expect(controles).toHaveCount(0);
    await expect(momento).toHaveCount(0);
    return;
  }
  await expect(momento).toBeVisible();
  await expect(momento.locator('input').first()).toBeVisible();
  await expect(controles).toHaveCount(
    await momento.locator('input, select, textarea, button').count(),
  );
}
