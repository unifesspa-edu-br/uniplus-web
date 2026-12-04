import type { Page } from '@playwright/test';

const EMISSOR = 'http://localhost:8080/realms/unifesspa';
const CONFIGURACAO = {
  apiUrl: 'http://localhost:5000',
  oidc: {
    issuerUrl: EMISSOR,
    clientId: 'portal-web',
    antecedenciaDaRenovacaoEmSegundos: 60,
    periodoMaximoDaSessaoEmSegundos: 86400,
  },
};
export async function simularServicos(page: Page): Promise<void> {
  await simularConfiguracaoDeExecucao(page);
  await simularCookiesOidc(page);
  await simularAutenticacaoSemSessao(page);
  await simularListaDeProcessos(page);
}

async function simularConfiguracaoDeExecucao(page: Page): Promise<void> {
  await page.route(/\/assets\/runtime-config\.json(\?.*)?$/, (route) =>
    route.fulfill({
      json: CONFIGURACAO,
    }),
  );
}

async function simularCookiesOidc(page: Page): Promise<void> {
  await page.route(`${EMISSOR}/protocol/openid-connect/3p-cookies/step1.html`, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<script>parent.postMessage("supported", "*");</script>',
    }),
  );
}

async function simularAutenticacaoSemSessao(page: Page): Promise<void> {
  await page.route(`${EMISSOR}/protocol/openid-connect/auth?*`, (route) => {
    const url = new URL(route.request().url());
    return route.fulfill({
      status: 302,
      headers: {
        location: `${url.searchParams.get('redirect_uri')}#error=login_required&state=${url.searchParams.get('state')}`,
      },
    });
  });
}

async function simularListaDeProcessos(page: Page): Promise<void> {
  await page.route(/\/api\/selecao\/certames(\?.*)?$/, (route) =>
    route.fulfill({
      status: 200,
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET, OPTIONS',
        'access-control-allow-headers': 'authorization, content-type, accept',
      },
      json: [],
    }),
  );
}
