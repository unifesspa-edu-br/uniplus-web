import { expect, test, type Locator, type Page } from '@playwright/test';
import { assertReflowContract, runAxeWcagAAAApplicable } from '@uniplus/shared-e2e';
import {
  instalarPreferencia,
  preferenciaDoProjeto,
} from '../support/preferencia-de-acessibilidade';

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
const SELETORES_DA_DECLARACAO = [
  '.portal-scroll',
  'main',
  '.declaracao section',
  '.declaracao section > *',
  '.portal-footer__bottom',
  '.portal-footer__bottom > *',
  '.portal-footer__bottom > .portal-footer__badges > a',
];

test.describe('Declaração de acessibilidade sem login @aaa', () => {
  test.beforeEach(async ({ page }, info) => {
    await instalarPreferencia(page, preferenciaDoProjeto(info.project.name));
    await simularServicos(page);
  });

  test('abre pelo rodapé e apresenta contato sem violações', async ({ page }) => {
    await page.goto('/processos');
    await page.locator('footer').getByRole('link', { name: 'Acessibilidade', exact: true }).click();
    await conferirPagina(page);
    expect((await runAxeWcagAAAApplicable(page)).violations).toEqual([]);
    await assertReflowContract(page);
    await conferirLarguraDosElementosDaDeclaracao(page);
  });

  test('alcança e abre o link do rodapé pelo teclado', async ({ page }) => {
    await page.goto('/processos');
    await expect(
      page.getByRole('heading', { name: 'Processos seletivos', level: 1 }),
    ).toBeVisible();
    await focarLinkDeAcessibilidade(page);
    await page.keyboard.press('Enter');
    await conferirPagina(page);
  });
});

async function focarLinkDeAcessibilidade(page: Page): Promise<void> {
  const link = page.locator('footer').getByRole('link', { name: 'Acessibilidade', exact: true });
  for (
    let tentativa = 0;
    tentativa < 100 && !(await link.evaluate((el) => el === document.activeElement));
    tentativa++
  ) {
    await page.keyboard.press('Tab');
  }
  await expect(link).toBeFocused();
  await conferirIndicadorDeFoco(link);
}

async function conferirIndicadorDeFoco(link: Locator): Promise<void> {
  expect(await link.evaluate((elemento) => getComputedStyle(elemento).outlineStyle)).not.toBe(
    'none',
  );
}

async function conferirLarguraDosElementosDaDeclaracao(page: Page): Promise<void> {
  for (const seletor of SELETORES_DA_DECLARACAO) {
    const elementos = page.locator(seletor);
    expect(await elementos.count()).toBeGreaterThan(0);
    for (const elemento of await elementos.all()) {
      await conferirLimitesDoElemento(elemento, seletor);
    }
  }
}

async function conferirLimitesDoElemento(elemento: Locator, seletor: string): Promise<void> {
  const dimensoes = await elemento.evaluate((el) => {
    const elementoRect = el.getBoundingClientRect();
    const scrollRect = document.querySelector('.portal-scroll')?.getBoundingClientRect();
    if (!scrollRect) throw new Error('Contêiner .portal-scroll não encontrado');
    return {
      excesso: el.scrollWidth - el.clientWidth,
      esquerda: elementoRect.left - Math.max(0, scrollRect.left),
      direita: Math.min(window.innerWidth, scrollRect.right) - elementoRect.right,
    };
  });
  expect(dimensoes.excesso, seletor).toBeLessThanOrEqual(0);
  expect(dimensoes.esquerda, seletor).toBeGreaterThanOrEqual(0);
  expect(dimensoes.direita, seletor).toBeGreaterThanOrEqual(0);
}

async function conferirPagina(page: Page): Promise<void> {
  await expect(page).toHaveURL(/\/acessibilidade$/);
  await expect(page.getByRole('heading', { name: 'Acessibilidade', level: 1 })).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'uniplus-suporte@unifesspa.edu.br' }),
  ).toHaveAttribute('href', 'mailto:uniplus-suporte@unifesspa.edu.br');
}

async function simularServicos(page: Page): Promise<void> {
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
