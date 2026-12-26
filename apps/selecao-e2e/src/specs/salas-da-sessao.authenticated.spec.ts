import { expect, test, type Page, type Route } from '@playwright/test';
import type { SessaoAgendadaDto } from '@uniplus/shared-data/selecao';
import { BANCA, SESSAO_POR_VIDEO, URL_DA_AGENDA } from '../fixtures/sessoes-da-banca';
import { ServidorDasSessoes } from '../support/api-das-sessoes-da-banca';

const SALA = 'https://sala.exemplo.invalid/entrevista';
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, accept',
};

function capacidades(route: Route) {
  return route.fulfill({
    headers: CORS,
    contentType: 'application/vnd.uniplus.capacidades-na-banca.v1+json',
    body: JSON.stringify({
      bancasDeHomologacao: [],
      bancasComSessoes: [{ ...BANCA, podeAbrirLinks: true }],
    }),
  });
}

const COM_LINK = { ...SESSAO_POR_VIDEO, linkDaEntrevistaInformado: true };

/** Abre a agenda a quem pode abrir as salas e devolve a contagem dos pedidos de link. */
async function abrirComSalas(page: Page, sessao: SessaoAgendadaDto = COM_LINK): Promise<string[]> {
  const pedidos: string[] = [];
  await new ServidorDasSessoes({ sessoes: [sessao] }).instalar(page);
  await page.route(/\/capacidades-na-banca(\?.*)?$/, (route) =>
    route.request().method() === 'OPTIONS'
      ? route.fulfill({ status: 204, headers: CORS })
      : capacidades(route),
  );
  await page.route(/\/sessoes\/[^/]+\/links$/, (route) => {
    if (route.request().method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: CORS });
    }
    pedidos.push(route.request().url());
    return route.fulfill({
      headers: CORS,
      contentType: 'application/vnd.uniplus.links-da-sessao-da-banca.v1+json',
      body: JSON.stringify({ linkDaEntrevista: SALA }),
    });
  });
  await page
    .context()
    .route(SALA, (route) =>
      route.fulfill({ contentType: 'text/html', body: '<h1>Sala de teste</h1>' }),
    );
  await page.goto(URL_DA_AGENDA);
  return pedidos;
}

test.describe('Sessões da banca: abrir as salas', () => {
  test('cada clique pede o endereço e abre a sala em nova aba', async ({ page }) => {
    const pedidos = await abrirComSalas(page);
    const botao = page.getByRole('button', { name: 'Abrir a sala da entrevista' });
    await expect(botao).toBeVisible();
    await expect(page.getByRole('button', { name: 'Abrir a sala da discussão' })).toHaveCount(0);
    expect(pedidos).toEqual([]);

    const [aba] = await Promise.all([page.waitForEvent('popup'), botao.click()]);
    await expect(aba).toHaveURL(SALA);
    expect(await aba.evaluate(() => window.opener)).toBeNull();
    const [outra] = await Promise.all([page.waitForEvent('popup'), botao.click()]);
    await expect(outra).toHaveURL(SALA);

    expect(pedidos).toHaveLength(2);
    expect(await page.content()).not.toContain('sala.exemplo.invalid');
  });

  test('sem link informado não há botão de sala nem pedido do endereço', async ({ page }) => {
    const pedidos = await abrirComSalas(page, SESSAO_POR_VIDEO);

    await expect(page.getByRole('cell', { name: 'Videoconferência' }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Abrir a sala/ })).toHaveCount(0);
    expect(pedidos).toEqual([]);
  });
});
