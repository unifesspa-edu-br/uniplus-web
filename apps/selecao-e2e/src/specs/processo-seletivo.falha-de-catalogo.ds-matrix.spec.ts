import { expect, test, type Page, type Route } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import { irAoPasso } from '../support/navega-passo';
import { PERMISSOES_DO_LEANDRO } from '../support/permissoes';
import { responder } from '../support/responder';
import { instalarPreferencia, temaDoProject } from '../support/tema';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  'access-control-allow-headers': 'authorization, accept',
};
const REGRAS = /\/api\/selecao\/regras-catalogo(\?.*)?$/;
const AVISO = 'Catálogos de regras';
const PASSOS_SEM_AVISO = [
  ['Fórmula e precisão', 'sel-step-formula'],
  ['Fator de Atenuação', 'sel-step-fada'],
  ['Eliminação', 'sel-step-eliminacao'],
] as const;

/** Responde 500 ao primeiro pedido das regras de desempate; as demais consultas respondem vazio. */
async function falharAsRegrasDeDesempate(page: Page): Promise<void> {
  await responder(page, /\/api\//, [], CORS);
  await mockPermissoesEfetivas(page, PERMISSOES_DO_LEANDRO);
  let falhas = 1;
  await page.route(REGRAS, async (route: Route) => {
    const tipo = new URL(route.request().url()).searchParams.get('tipo');
    const falha = route.request().method() === 'GET' && tipo === 'CRITERIO_DESEMPATE' && falhas > 0;
    if (!falha) return route.fallback();
    falhas -= 1;
    await route.fulfill({
      status: 500,
      headers: { ...CORS, 'content-type': 'application/problem+json' },
      body: JSON.stringify({
        type: 'about:blank',
        title: 'Erro interno do servidor',
        status: 500,
        code: 'uniplus.internal.unexpected',
      }),
    });
  });
}

/** Os GET feitos à API a partir daqui, cada um com o caminho e o tipo de regra pedido. */
function observarPedidos(page: Page): string[] {
  const pedidos: string[] = [];
  page.on('request', (pedido) => {
    const url = new URL(pedido.url());
    if (pedido.method() !== 'GET' || !url.pathname.includes('/api/')) return;
    pedidos.push(`${url.pathname}?tipo=${url.searchParams.get('tipo') ?? ''}`);
  });
  return pedidos;
}

/** O aviso da falha das regras dentro de um passo, esteja ele à vista ou não. */
const avisoDasRegras = (page: Page, passo: string) =>
  page.locator(`${passo} ui-falha-de-leitura`).filter({ hasText: AVISO });

test.describe('Falha de um catálogo de regras — matriz DS @ds', () => {
  test.beforeEach(async ({ page }, info) => {
    await falharAsRegrasDeDesempate(page);
    await instalarPreferencia(page, temaDoProject(info.project.name));
    await page.goto('/processo-seletivo/novo');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('avisa só no passo que usa a lista que falhou', async ({ page }, info) => {
    for (const [rotulo, passo] of PASSOS_SEM_AVISO) {
      await irAoPasso(page, rotulo, info);
      await expect(page.getByRole('heading', { level: 1 })).toContainText(rotulo);
      await expect(avisoDasRegras(page, passo)).toHaveCount(0);
    }

    await irAoPasso(page, 'Desempate', info);

    await expect(avisoDasRegras(page, 'sel-step-desempate').getByText(AVISO)).toBeVisible();
  });

  test('com Enter, pede só a lista que falhou e leva o foco ao título do passo', async ({
    page,
  }, info) => {
    await irAoPasso(page, 'Desempate', info);
    const aviso = avisoDasRegras(page, 'sel-step-desempate');
    await aviso.getByRole('button', { name: 'Tentar novamente' }).focus();
    const pedidos = observarPedidos(page);

    await page.keyboard.press('Enter');

    await expect(aviso).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    expect(pedidos).toEqual(['/api/selecao/regras-catalogo?tipo=CRITERIO_DESEMPATE']);
  });
});
