import type { Page } from '@playwright/test';

const EMISSOR = 'http://localhost:8080/realms/unifesspa';
const ENDERECO_DE_AUTORIZACAO = `${EMISSOR}/protocol/openid-connect/auth?*`;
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
  await simularAcessoSemSessao(page);
  await simularListaDeProcessos(page);
}

export async function simularAcessoSemSessao(page: Page): Promise<void> {
  await simularConfiguracaoDeExecucao(page);
  await simularCookiesOidc(page);
  await simularAutenticacaoSemSessao(page);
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
  await page.route(ENDERECO_DE_AUTORIZACAO, (route) => {
    const url = new URL(route.request().url());
    const destino = `${url.searchParams.get('redirect_uri')}#error=login_required&state=${url.searchParams.get('state')}`;
    // WebKit não aceita redirecionamento no fulfill; Chromium bloqueia location.replace.
    if (page.context().browser()?.browserType().name() === 'webkit') {
      return route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: `<script>location.replace(${JSON.stringify(destino)});</script>`,
      });
    }
    return route.fulfill({ status: 302, headers: { location: destino } });
  });
}

export async function retirarSimulacaoDeAutenticacaoSemSessao(page: Page): Promise<void> {
  await page.unroute(ENDERECO_DE_AUTORIZACAO);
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
