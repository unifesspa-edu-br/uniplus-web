import type { Page, Route } from '@playwright/test';

const origem = new URL(process.env['BASE_URL'] || 'http://localhost:4202').origin;
const emissor = `${origem}/realms/unifesspa`;
export async function simularServicos(page: Page): Promise<void> {
  await page.route(/\/assets\/runtime-config\.json(\?.*)?$/, (rota) =>
    rota.fulfill({
      json: {
        apiUrl: 'http://localhost:5000',
        oidc: {
          issuerUrl: emissor,
          clientId: 'portal-web',
          antecedenciaDaRenovacaoEmSegundos: 60,
          periodoMaximoDaSessaoEmSegundos: 86400,
        },
      },
    }),
  );
}

export async function simularAutenticacao(page: Page): Promise<void> {
  await page.route(`${emissor}/protocol/openid-connect/3p-cookies/step1.html`, (rota) =>
    rota.fulfill({
      contentType: 'text/html',
      body: '<script>parent.postMessage("supported", "*");</script>',
    }),
  );
  await page.route(`${emissor}/protocol/openid-connect/auth?*`, retornarSemLogin);
}

function retornarSemLogin(rota: Route): Promise<void> {
  const url = new URL(rota.request().url());
  const retorno = `${url.searchParams.get('redirect_uri')}#error=login_required&state=${url.searchParams.get('state')}`;
  return rota.fulfill({
    contentType: 'text/html',
    body: `<script>location.replace(${JSON.stringify(retorno)});</script>`,
  });
}
