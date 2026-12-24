import { expect, test, type Locator, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import {
  DOCUMENTO_CORRETOR_ID,
  ATOS_COM_CORRECAO,
  atoDoProcesso,
} from '../fixtures/processo-da-revisao';
import { CORS_HEADERS } from '../support/api-da-revisao';
import { abrirPublicacoes } from '../support/publicacoes';
import { identificadoresDe, medirTransbordo } from '../support/medicoes-do-passo';

/**
 * Documentos publicados pelo processo: o ato tem a data do ato (um dia, sem instante) e o
 * instante em que foi publicado. As duas colunas são dados diferentes: a data do ato não anda um
 * dia com o fuso de quem lê, e o instante da publicação aparece com a hora.
 */

const DATA_DO_ATO = '15/01/2027';
const FUSOS_EXTREMOS = ['Pacific/Pago_Pago', 'Pacific/Kiritimati'] as const;

async function simularAtos(page: Page, atos: readonly unknown[]): Promise<void> {
  await page.route(/\/atos(\?.*)?$/, (route) =>
    route.fulfill({ headers: CORS_HEADERS, json: atos }),
  );
}

async function abrirPublicacoesComAtos(
  page: Page,
  nomeDoProject: string,
  atos?: readonly unknown[],
): Promise<void> {
  await abrirPublicacoes(page, nomeDoProject, atos ? () => simularAtos(page, atos) : undefined);
  // Abaixo de 768 px a tabela vira pilha de cartões e perde o papel de tabela: o elemento fica.
  await expect(linha(page)).toBeVisible();
}

const linha = (page: Page) => page.locator('tbody tr').first();

test.describe('Publicações do processo — data do ato e instante da publicação @ds', () => {
  test('distingue as colunas "Data do ato" e "Publicado em"', async ({ page }, testInfo) => {
    await abrirPublicacoesComAtos(page, testInfo.project.name);

    await expect(page.locator('th[scope="col"]', { hasText: 'Data do ato' })).toHaveCount(1);
    await expect(page.locator('th[scope="col"]', { hasText: 'Publicado em' })).toHaveCount(1);
    await expect(linha(page).locator('td[data-label="Data do ato"]')).toHaveText(DATA_DO_ATO);
    await expect(linha(page).locator('td[data-label="Publicado em"]')).toContainText(/\d{2}:\d{2}/);
  });

  for (const fuso of FUSOS_EXTREMOS) {
    test.describe(`leitor em ${fuso}`, () => {
      test.use({ timezoneId: fuso });

      test('a data do ato não anda um dia com o fuso de quem lê', async ({ page }, testInfo) => {
        await abrirPublicacoesComAtos(page, testInfo.project.name);

        await expect(linha(page).locator('td[data-label="Data do ato"]')).toHaveText(DATA_DO_ATO);
      });
    });
  }

  test('não viola WCAG 2.1 AA nem transborda', async ({ page }, testInfo) => {
    await abrirPublicacoesComAtos(page, testInfo.project.name);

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
  await abrirPublicacoesComAtos(page, testInfo.project.name, ATOS_COM_CORRECAO);
  await simularAcessoAoDocumentoDaErrata(page);
  expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  await page.setViewportSize({ width: 320, height: 800 });
  expect((await medirTransbordo(page)).documento).toBeLessThanOrEqual(1);
  await abrirPeloAviso(page);
});

const ITEM_PREVISTO = {
  tipoCodigo: 'RESULTADO_HOMOLOGACAO',
  tipoNome: 'Resultado da homologação',
  papel: { codigo: 'PRELIMINAR', rotulo: 'Preliminar' },
  ciclo: 1,
  cicloNovoNaRetificacao: null,
  prazoDeRecurso: null,
  publicacoesAnteriores: [],
  correcoes: [],
  podePublicar: true,
};

const PREVISTOS = [
  {
    ...ITEM_PREVISTO,
    id: 'aberto',
    situacao: { codigo: 'ABERTO', rotulo: 'Aberto' },
    ato: null,
    impedimento: { codigo: 'uniplus.teste.fase_em_andamento', mensagem: 'A fase não terminou.' },
  },
  {
    ...ITEM_PREVISTO,
    id: 'publicado',
    situacao: { codigo: 'PUBLICADO', rotulo: 'Publicado' },
    ato: atoDoProcesso(),
    impedimento: null,
  },
];

async function simularPrevistos(page: Page): Promise<void> {
  const fase = {
    id: 'f1',
    codigo: 'INSCRICAO',
    ordem: 1,
    unidadeResponsavel: null,
    temPermissaoParaPublicar: true,
    produtos: PREVISTOS,
    etapas: [],
  };
  const politicaDeDivulgacao = { camposPublicos: [], justificativa: null };
  const json = { numeroDaVersao: 1, politicaDeDivulgacao, fases: [fase], etapasSemFase: [] };
  await page.route(/\/produtos-previstos$/, (route) =>
    route.fulfill({ headers: CORS_HEADERS, json }),
  );
}

/** Lado a lado, o segundo valor começa na altura do primeiro. */
async function comecaAbaixo(primeiro: Locator, segundo: Locator): Promise<boolean> {
  await expect(segundo).toBeVisible();
  const [deCima, deBaixo] = await Promise.all([primeiro.boundingBox(), segundo.boundingBox()]);
  if (!deCima || !deBaixo) return false;
  return deBaixo.y >= deCima.y + deCima.height - 1;
}

test.describe('Publicações do processo — valores da célula em 320 px @ds', () => {
  test.use({ viewport: { width: 320, height: 800 } });

  test('em Documentos publicados, a assinatura fica abaixo do nome', async ({ page }, testInfo) => {
    await abrirPublicacoesComAtos(page, testInfo.project.name);
    const celula = linha(page).locator('td[data-label="Documento"]');
    const nome = celula.locator('.table-responsive__primary');

    expect(await comecaAbaixo(nome, celula.getByText(/^Assinado por/))).toBe(true);
  });

  test('em Previstos no edital, cada valor fica abaixo do anterior', async ({ page }, testInfo) => {
    await abrirPublicacoes(page, testInfo.project.name, () => simularPrevistos(page));
    const linhas = page.locator('sel-previstos-no-edital tbody tr');
    const nome = linhas.first().locator('.table-responsive__primary');
    const situacao = linhas.last().locator('td[data-label="Situação"]');

    expect(await comecaAbaixo(nome, linhas.first().getByText('A fase não terminou.'))).toBe(true);
    expect(
      await comecaAbaixo(situacao.getByText(/^Publicado em/), situacao.getByText(/número/i)),
    ).toBe(true);
  });
});
