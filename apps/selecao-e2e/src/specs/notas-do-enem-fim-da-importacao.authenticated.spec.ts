import { expect, test, type Page, type Route } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';

import { SITUACAO_DA_IMPORTACAO } from '../fixtures/fim-da-importacao';
import { simularApi } from '../fixtures/notas-do-enem';
import { abrir, identificadoresDe } from '../support/passos-da-tela-de-notas-do-enem';

const CONFIRMAR = 'Confirmar o fim da importação';
const ROTA = /\/confirmacoes-da-importacao-das-notas$/;
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'authorization, accept, content-type, idempotency-key',
};

const PRONTA = { ...SITUACAO_DA_IMPORTACAO, impedimentos: [] };
const CONFIRMADA = {
  ...PRONTA,
  confirmacao: {
    id: '01960000-0000-7000-0000-0000000005ee',
    confirmadaEm: '2027-01-21T18:00:00Z',
    vale: true,
    motivoDeNaoValer: null,
  },
  calculo: {
    situacao: { codigo: 'CALCULADA', rotulo: 'Classificação calculada' },
    calculoId: null,
  },
};

interface Confirmacoes {
  readonly chaves: string[];
}

/** A etapa começa sem confirmação; depois do POST, a consulta a devolve confirmada. */
async function simularConfirmacao(page: Page): Promise<Confirmacoes> {
  const chaves: string[] = [];
  await page.route(ROTA, (route) => atender(route, chaves));
  return { chaves };
}

async function atender(route: Route, chaves: string[]): Promise<void> {
  const requisicao = route.request();
  if (requisicao.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
  if (requisicao.method() === 'POST') {
    chaves.push(requisicao.headers()['idempotency-key'] ?? '');
    const corpo = { id: CONFIRMADA.confirmacao.id, confirmadaEm: '2027-01-21T18:00:00Z' };
    return route.fulfill({ status: 201, headers: CORS, json: corpo });
  }
  return route.fulfill({ headers: CORS, json: chaves.length > 0 ? CONFIRMADA : PRONTA });
}

test('a presidência confirma o fim da importação só com o teclado', async ({ page }) => {
  await simularApi(page);
  const confirmacoes = await simularConfirmacao(page);
  await abrir(page);
  const secao = page.getByRole('region', { name: 'Fim da importação' });

  await secao.getByRole('button', { name: CONFIRMAR }).press('Enter');
  const dialogo = page.getByRole('dialog', { name: CONFIRMAR });
  await expect(dialogo).toContainText('o cálculo da classificação começa');
  expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  await dialogo.getByRole('button', { name: 'Confirmar', exact: true }).press('Enter');

  await expect(dialogo).toBeHidden();
  await expect(secao.getByText('Classificação calculada')).toBeVisible();
  await expect(secao.getByRole('button', { name: CONFIRMAR })).toHaveCount(0);
  await expect(secao.getByRole('heading', { name: 'Fim da importação' })).toBeFocused();
  expect(confirmacoes.chaves).toHaveLength(1);
  expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
});

test('em 320 px a seção e a segunda confirmação não rolam na horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await simularApi(page);
  await simularConfirmacao(page);
  await abrir(page);
  const semRolagem = () =>
    page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const botao = page.getByRole('button', { name: CONFIRMAR });
  await expect(botao).toBeVisible();
  expect(await semRolagem()).toBe(true);

  await botao.click();

  await expect(page.getByRole('dialog', { name: CONFIRMAR })).toBeVisible();
  expect(await semRolagem()).toBe(true);
});
