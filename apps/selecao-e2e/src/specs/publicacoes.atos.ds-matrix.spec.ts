import { expect, test, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import {
  PROCESSO_ID,
  DOCUMENTO_CORRETOR_ID,
  ATOS_COM_CORRECAO,
} from '../fixtures/processo-da-revisao';
import { CORS_HEADERS, mockarProcesso, prepararARevisao } from '../support/api-da-revisao';
import { identificadoresDe, medirTransbordo } from '../support/medicoes-do-passo';
import { responderCatalogos } from '../support/responder';

/**
 * Documentos publicados pelo processo: o ato tem a data do ato (um dia, sem instante) e o
 * instante em que foi publicado. As duas colunas são dados diferentes: a data do ato não anda um
 * dia com o fuso de quem lê, e o instante da publicação aparece com a hora.
 */

const DATA_DO_ATO = '15/01/2027';
const FUSOS_EXTREMOS = ['Pacific/Pago_Pago', 'Pacific/Kiritimati'] as const;

async function prepararCatalogosDePublicacoes(page: Page): Promise<void> {
  await responderCatalogos(
    page,
    [
      ['selecao/campos-divulgacao', []],
      ['configuracao/tipos-de-fase', []],
    ],
    CORS_HEADERS,
  );
}

async function simularAtos(page: Page, atos: readonly unknown[]): Promise<void> {
  await page.route(/\/atos(\?.*)?$/, (route) =>
    route.fulfill({ headers: CORS_HEADERS, json: atos }),
  );
}

async function abrirPublicacoes(
  page: Page,
  nomeDoProject: string,
  atos?: readonly unknown[],
): Promise<void> {
  await prepararARevisao(page, nomeDoProject);
  await prepararCatalogosDePublicacoes(page);
  await mockarProcesso(page, { status: 'publicado' });
  if (atos) await simularAtos(page, atos);
  await page.goto(`/processo-seletivo/${PROCESSO_ID}/publicacoes`);
  // Abaixo de 768 px a tabela vira pilha de cartões e perde o papel de tabela: o elemento fica.
  await expect(linha(page)).toBeVisible();
}

const linha = (page: Page) => page.locator('tbody tr').first();

test.describe('Publicações do processo — data do ato e instante da publicação @ds', () => {
  test('distingue as colunas "Data do ato" e "Publicado em"', async ({ page }, testInfo) => {
    await abrirPublicacoes(page, testInfo.project.name);

    await expect(page.locator('th[scope="col"]', { hasText: 'Data do ato' })).toHaveCount(1);
    await expect(page.locator('th[scope="col"]', { hasText: 'Publicado em' })).toHaveCount(1);
    await expect(linha(page).locator('td[data-label="Data do ato"]')).toHaveText(DATA_DO_ATO);
    await expect(linha(page).locator('td[data-label="Publicado em"]')).toContainText(/\d{2}:\d{2}/);
  });

  for (const fuso of FUSOS_EXTREMOS) {
    test.describe(`leitor em ${fuso}`, () => {
      test.use({ timezoneId: fuso });

      test('a data do ato não anda um dia com o fuso de quem lê', async ({ page }, testInfo) => {
        await abrirPublicacoes(page, testInfo.project.name);

        await expect(linha(page).locator('td[data-label="Data do ato"]')).toHaveText(DATA_DO_ATO);
      });
    });
  }

  test('não viola WCAG 2.1 AA nem transborda', async ({ page }, testInfo) => {
    await abrirPublicacoes(page, testInfo.project.name);

    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
    const medida = await medirTransbordo(page);
    expect(medida.documento).toBeLessThanOrEqual(1);
  });
});

async function simularAcessoAoDocumentoDaErrata(page: Page): Promise<void> {
  await page.route(new RegExp(`/documentos-a-publicar/${DOCUMENTO_CORRETOR_ID}/acesso$`), (route) =>
    route.fulfill({ headers: CORS_HEADERS, json: { url: 'https://acervo.example/errata.pdf' } }),
  );
  await page
    .context()
    .route('https://acervo.example/errata.pdf', (route) => route.fulfill({ body: 'PDF fictício' }));
}

async function abrirPeloAviso(page: Page): Promise<void> {
  const aviso = linha(page)
    .locator('td[data-label="Documento"]')
    .getByRole('button', { name: /Teve errata: Errata nº 002\/2027/ });
  await expect(aviso).toBeVisible();
  const novaAba = page.waitForEvent('popup');
  await aviso.click();
  await expect(await novaAba).toHaveURL('https://acervo.example/errata.pdf');
}

test('abre o documento da errata pelo aviso @ds', async ({ page }, testInfo) => {
  await simularAcessoAoDocumentoDaErrata(page);
  await abrirPublicacoes(page, testInfo.project.name, ATOS_COM_CORRECAO);
  expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  await page.setViewportSize({ width: 320, height: 800 });
  expect((await medirTransbordo(page)).documento).toBeLessThanOrEqual(1);
  await abrirPeloAviso(page);
});
