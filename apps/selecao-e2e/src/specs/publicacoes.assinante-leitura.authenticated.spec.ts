import { expect, test, type Page, type Route } from '@playwright/test';
import { PROCESSO_ID } from '../fixtures/processo-da-revisao';
import { previstosDoProcesso } from '../fixtures/publicacoes-da-fase';
import { PublicacoesSimuladas } from '../support/api-das-publicacoes-da-fase';
import {
  DOCUMENTO_PRONTO,
  SEM_CALCULO,
  documentoPronto,
  responder,
  rotear,
} from '../support/api-do-resultado';

const previstos = previstosDoProcesso(null);
const item = previstos.fases[0].produtos[0];
const base = `/api/selecao/processos-seletivos/${PROCESSO_ID}/produtos-previstos`;
const impedimentos = `${base}/${item.id}/impedimentos-da-publicacao`;
const documento = `${base}/${item.id}/documentos-do-resultado/019fa500-0000-7000-8000-000000000003`;

async function preparar(page: Page): Promise<void> {
  await new PublicacoesSimuladas(['selecao:documentos-da-fase:publicar']).instalar(page);
  const fases = [{ ...previstos.fases[0], produtos: [{ ...item, decideClassificacao: true }] }];
  await rotear(page, base, (route) => responder(route, { ...previstos, fases }));
  await rotear(page, documento, (route) => responder(route, documentoPronto()));
}

async function abrir(page: Page): Promise<void> {
  await page.goto(`/processo-seletivo/${PROCESSO_ID}/publicacoes`);
  await page.getByRole('button', { name: 'Publicar Resultado da inscrição' }).click();
  await expect(page.locator('#pub-form')).toBeVisible();
}

for (const cenario of ['manual', 'gerada'] as const) {
  test(`aguarda a leitura antes de decidir quem assina: ${cenario}`, async ({ page }) => {
    await preparar(page);
    const pendentes: Route[] = [];
    await rotear(page, impedimentos, async (route) => {
      if (route.request().method() === 'OPTIONS') return responder(route, {});
      pendentes.push(route);
    });
    await abrir(page);
    await expect.poll(() => pendentes.length).toBe(1);
    await expect(page.getByLabel('Quem assina')).toHaveCount(0);
    await expect(
      page.getByRole('status').filter({ hasText: 'Lendo a lista gerada.' }),
    ).toBeVisible();
    await page.getByLabel('Número', { exact: true }).fill('03/2027');
    await responder(pendentes[0], cenario === 'manual' ? SEM_CALCULO : DOCUMENTO_PRONTO);
    await expect(page.getByRole('status').filter({ hasText: 'Lendo a lista gerada.' })).toHaveCount(
      0,
    );
    await expect(page.getByLabel('Quem assina')).toHaveCount(cenario === 'manual' ? 1 : 0);
    await expect(page.getByLabel('Quem assina')).toBeVisible({ visible: cenario === 'manual' });
    await expect(page.getByLabel('Número', { exact: true })).toHaveValue('03/2027');
    await expect(page.getByLabel('Número', { exact: true })).toBeFocused();
  });
}

test('após falha, relê pela interface e preserva o valor informado', async ({ page }) => {
  await preparar(page);
  await rotear(page, impedimentos, (route) =>
    responder(route, { title: 'Indisponível', status: 500 }, 500),
  );
  await abrir(page);
  await expect(page.getByText('Não foi possível ler a lista gerada.')).toBeVisible();
  await expect(page.getByLabel('Quem assina')).toHaveCount(0);
  await page.getByLabel('Número', { exact: true }).fill('03/2027');
  await rotear(page, impedimentos, (route) => responder(route, SEM_CALCULO));
  const reler = page.getByRole('button', { name: 'Ler de novo' });
  await reler.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Quem assina')).toBeVisible();
  await expect(page.getByLabel('Número', { exact: true })).toHaveValue('03/2027');
});
