import { expect, test, type Page, type Route } from '@playwright/test';
import { mockPermissoesEfetivas, runAxeWcagAA } from '@uniplus/shared-e2e';

import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import { isolarDaApi } from '../support/isolar-da-api';
import { mockarCausasDaPendencia } from '../support/vocabulario-das-causas';

/**
 * Pendências do cálculo da classificação (UNI-REQ-0429), com a API simulada no formato do contrato
 * e o Keycloak do ambiente local preparado. A tela não mostra dado de pessoa: só o número fictício
 * da inscrição, os cursos e as edições do ENEM.
 */
const PROCESSO = '01960000-0000-7000-0000-000000000b01';
const PRODUTO = '01960000-0000-7000-0000-000000000b02';
const TELA = `/processo-seletivo/${PROCESSO}/classificacao/${PRODUTO}/pendencias`;
const ROTA = /\/calculos-da-classificacao\/pendencias\?/;
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-expose-headers': 'Link, X-Total-Count',
  'access-control-allow-headers': 'authorization, accept, content-type',
};

const linha = (numero: string) => ({
  inscricaoId: `01960000-0000-7000-0000-0000000${numero.slice(-5)}`,
  numeroInscricao: numero,
  cursos: [
    { ofertaCursoOrigemId: '01960000-0000-7000-0000-000000000c01', nome: 'Medicina' },
    { ofertaCursoOrigemId: '01960000-0000-7000-0000-000000000c02', nome: 'Direito' },
  ],
  edicoes: ['2025', '2026'],
});

interface Resposta {
  readonly status?: number;
  readonly corpo: unknown;
  readonly cabecalhos?: Record<string, string>;
}

async function atender(route: Route, resposta: Resposta): Promise<void> {
  if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
  const status = resposta.status ?? 200;
  await route.fulfill({
    status,
    headers: { ...CORS, ...resposta.cabecalhos },
    contentType: status === 200 ? 'application/json' : 'application/problem+json',
    body: JSON.stringify(resposta.corpo),
  });
}

/** Simula a consulta e devolve os parâmetros de cada pedido recebido. */
async function simular(
  page: Page,
  responder: (parametros: URLSearchParams) => Resposta,
): Promise<URLSearchParams[]> {
  const pedidos: URLSearchParams[] = [];
  await isolarDaApi(page);
  await mockPermissoesEfetivas(page, ['selecao:classificacao:consultar']);
  await mockarCausasDaPendencia(page);
  await page.route(ROTA, async (route) => {
    const parametros = new URL(route.request().url()).searchParams;
    if (route.request().method() === 'GET') pedidos.push(parametros);
    await atender(route, responder(parametros));
  });
  return pedidos;
}

const comTotal = (linhas: unknown[], total = linhas.length): Resposta => ({
  corpo: linhas,
  cabecalhos: { 'X-Total-Count': `${total}` },
});

const campoDaCausa = (page: Page) => page.getByLabel('Causa', { exact: true });
const linhasDaTabela = (page: Page) => page.getByRole('table').locator('tbody tr');

test.describe('Pendências do cálculo da classificação', () => {
  test('o endereço com a causa mostra as inscrições, os cursos e as edições', async ({ page }) => {
    await simular(page, () => comTotal([linha('2027-000101'), linha('2027-000102')]));

    await page.goto(`${TELA}?causa=CONFLITO_DO_INEP`);

    await expect(campoDaCausa(page)).toHaveValue('CONFLITO_DO_INEP');
    await expect(linhasDaTabela(page)).toHaveCount(2);
    await expect(linhasDaTabela(page).first()).toContainText('2027-000101');
    await expect(linhasDaTabela(page).first().getByRole('listitem')).toHaveText([
      'Medicina',
      'Direito',
    ]);
    await expect(linhasDaTabela(page).first()).toContainText('2025, 2026');
    await expect(page.getByRole('status').filter({ hasText: 'no total' })).toHaveText(
      'Conflito do INEP sem decisão: 2 inscrições no total, 2 nesta página.',
    );
    expect(page.url()).not.toContain('2027-000101');
    expect((await runAxeWcagAA(page)).violations).toEqual([]);
  });

  test('a causa escolhida vai para o endereço, e a lista vazia a cita', async ({ page }) => {
    const pedidos = await simular(page, () => comTotal([]));
    await page.goto(TELA);
    await expect(page.getByText('Escolha uma causa para ver as inscrições')).toBeVisible();
    expect(pedidos).toHaveLength(0);

    await campoDaCausa(page).focus();
    await campoDaCausa(page).selectOption('SEM_MODALIDADE');

    await expect(page).toHaveURL(/causa=SEM_MODALIDADE$/);
    await expect(page.getByText('Nenhuma inscrição sem modalidade de concorrência.')).toBeVisible();
    await expect(campoDaCausa(page)).toBeFocused();
  });

  test('causa desconhecida no endereço pede uma escolha, sem consultar', async ({ page }) => {
    const pedidos = await simular(page, () => comTotal([]));

    await page.goto(`${TELA}?causa=OUTRA_COISA`);

    await expect(page.getByText('Escolha uma causa para ver as inscrições')).toBeVisible();
    await expect(campoDaCausa(page)).toHaveValue('');
    expect(pedidos).toHaveLength(0);
  });

  test('as páginas seguem o cursor, sem repetir inscrição', async ({ page }) => {
    const pedidos = await simular(page, (parametros) =>
      parametros.get('cursor') === 'SEGUNDA'
        ? { corpo: [linha('2027-000103')] }
        : {
            corpo: [linha('2027-000101'), linha('2027-000102')],
            cabecalhos: {
              'X-Total-Count': '3',
              Link: '<https://api.invalid/pendencias?cursor=SEGUNDA&direction=next>; rel="next"',
            },
          },
    );
    await page.goto(`${TELA}?causa=NOTA_AUSENTE`);
    await expect(linhasDaTabela(page)).toHaveCount(2);

    const proximo = page.getByRole('button', { name: 'Próximo' });
    await proximo.focus();
    await page.keyboard.press('Enter');

    await expect(linhasDaTabela(page)).toHaveCount(1);
    await expect(linhasDaTabela(page).first()).toContainText('2027-000103');
    await expect(page.getByRole('status').filter({ hasText: 'no total' })).toContainText(
      '3 inscrições no total, 1 nesta página',
    );
    expect(pedidos.map((pedido) => pedido.get('cursor'))).toEqual([null, 'SEGUNDA']);
  });

  test('a causa e as páginas são escolhidas só com o teclado', async ({ page }) => {
    await simular(page, (parametros) =>
      parametros.get('cursor') === 'SEGUNDA'
        ? { corpo: [linha('2027-000103')] }
        : {
            corpo: [linha('2027-000101'), linha('2027-000102')],
            cabecalhos: {
              'X-Total-Count': '3',
              Link: '<https://api.invalid/pendencias?cursor=SEGUNDA&direction=next>; rel="next"',
            },
          },
    );
    await page.goto(TELA);
    await expect(page.getByText('Escolha uma causa para ver as inscrições')).toBeVisible();

    await tabularAte(page, campoDaCausa(page));
    await page.keyboard.press('ArrowDown');

    await expect(page).toHaveURL(/causa=[A-Z_]+$/);
    await expect(linhasDaTabela(page)).toHaveCount(2);
    await tabularAte(page, page.getByRole('button', { name: 'Próximo' }));
    await page.keyboard.press('Enter');
    await expect(linhasDaTabela(page)).toHaveCount(1);
    await expect(linhasDaTabela(page).first()).toContainText('2027-000103');
  });

  test('inscrições ainda abertas: mostra o texto da API, sem lista', async ({ page }) => {
    await simular(page, () => ({
      status: 422,
      corpo: {
        type: 'about:blank',
        title: 'Cálculo impedido',
        status: 422,
        code: 'uniplus.selecao.notas_do_enem.inscricoes_em_andamento',
        detail: 'O período de inscrição ainda não terminou.',
        traceId: 'a'.repeat(32),
      },
    }));

    await page.goto(`${TELA}?causa=SEM_MODALIDADE`);

    await expect(page.getByText('Não é possível consultar as pendências')).toBeVisible();
    await expect(page.getByText('O período de inscrição ainda não terminou.')).toBeVisible();
    await expect(page.getByRole('table')).toHaveCount(0);
  });

  test('quem não pode atuar no processo lê o texto da API no acesso negado', async ({ page }) => {
    const motivo = 'Quem está inscrito neste processo não pode atuar nele.';
    await simular(page, () => ({
      status: 403,
      corpo: {
        type: 'about:blank',
        title: 'Acesso negado',
        status: 403,
        code: 'uniplus.auth.impedido_por_inscricao_no_processo',
        detail: motivo,
        traceId: 'a'.repeat(32),
      },
    }));

    await page.goto(`${TELA}?causa=SEM_MODALIDADE`);

    await expect(page).toHaveURL(/\/acesso-negado$/);
    await expect(page.getByText(motivo)).toBeVisible();
  });

  test('a 320 px a tela não rola para o lado', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await simular(page, () => comTotal([linha('2027-000101')]));

    await page.goto(`${TELA}?causa=NOTA_DIVERGENTE`);

    await expect(linhasDaTabela(page)).toHaveCount(1);
    const sobra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(sobra).toBeLessThanOrEqual(0);
  });
});
