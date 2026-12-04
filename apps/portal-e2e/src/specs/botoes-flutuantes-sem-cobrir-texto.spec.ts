import { expect, test, type Page } from '@playwright/test';

const JANELAS = [
  { width: 320, height: 720 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 900 },
];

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

async function prepararAcessoAnonimo(page: Page): Promise<void> {
  await page.route(/\/assets\/runtime-config\.json(\?.*)?$/, (rota) =>
    rota.fulfill({ json: CONFIGURACAO }),
  );
  await page.route(`${EMISSOR}/protocol/openid-connect/3p-cookies/step1.html`, (rota) =>
    rota.fulfill({
      contentType: 'text/html',
      body: '<script>parent.postMessage("supported", "*");</script>',
    }),
  );
  await prepararAutenticacao(page);
}

async function prepararAutenticacao(page: Page): Promise<void> {
  await page.route(`${EMISSOR}/protocol/openid-connect/auth?*`, (rota) => {
    const url = new URL(rota.request().url());
    const destino = `${url.searchParams.get('redirect_uri')}#error=login_required&state=${url.searchParams.get('state')}`;
    return rota.fulfill({ status: 302, headers: { location: destino } });
  });
}

const BOTOES = '[vw-access-button], .uni-back-to-top.is-visible';
const CONTEUDO =
  'p, a, button, h1, h2, h3, h4, h5, h6, [aria-disabled="true"], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** Elementos visíveis do conteúdo cujo texto (ou caixa, se não tiver texto) toca os botões flutuantes. */
async function elementosCobertos(page: Page, somenteFoco = false): Promise<string[]> {
  return page.evaluate(
    ({ botoes, conteudo, somenteFoco: foco }) => {
      const flutuantes = [...document.querySelectorAll(botoes)];
      const caixas = flutuantes.map((el) => el.getBoundingClientRect());
      const candidatos = foco
        ? [document.activeElement].filter((el): el is Element => !!el)
        : [...document.querySelectorAll(`.portal-scroll :is(${conteudo})`)];
      return candidatos
        .filter((el) => !flutuantes.some((botao) => botao.contains(el)) && el.checkVisibility())
        .filter((el) => {
          const intervalo = document.createRange();
          intervalo.selectNodeContents(el);
          const texto = intervalo.getBoundingClientRect();
          const caixa = texto.width > 0 ? texto : el.getBoundingClientRect();
          return (
            caixa.width > 0 &&
            caixa.height > 0 &&
            caixas.some(
              (outra) =>
                caixa.left < outra.right &&
                caixa.right > outra.left &&
                caixa.top < outra.bottom &&
                caixa.bottom > outra.top,
            )
          );
        })
        .map((el) => el.outerHTML.slice(0, 160));
    },
    { botoes: BOTOES, conteudo: CONTEUDO, somenteFoco },
  );
}

async function conferirTexto(page: Page): Promise<void> {
  expect(await elementosCobertos(page), 'Elementos cobertos pelos botões').toEqual([]);
}

async function conferirFoco(page: Page): Promise<void> {
  for (let indice = 0; indice < 40; indice++) {
    await page.keyboard.press('Tab');
    if ((await page.locator(':focus').count()) === 0) return;
    expect(await elementosCobertos(page, true), 'Foco coberto pelos botões').toEqual([]);
  }
  throw new Error('A navegação por Tab não chegou ao fim em 40 elementos');
}

async function conferirRolagem(page: Page): Promise<void> {
  const rolagem = page.locator('.portal-scroll');
  for (const percentual of [0, 25, 50, 75, 100]) {
    await rolagem.evaluate((el, valor) => {
      el.scrollTop = ((el.scrollHeight - el.clientHeight) * valor) / 100;
    }, percentual);
    await conferirTexto(page);
  }
}

async function conferirPagina(page: Page): Promise<void> {
  const vlibras = page.locator('[vw-access-button]');
  await expect(
    vlibras.locator('img').first(),
    'O widget VLibras local deve carregar',
  ).toBeVisible();
  await conferirTexto(page);
  await expect.poll(() => vlibras.evaluate((el: HTMLElement) => el.style.width)).toBe('200px');
  await expect(vlibras).toHaveCSS('width', '40px');
  await conferirTexto(page);
  await conferirFoco(page);
  await conferirRolagem(page);
}

for (const janela of JANELAS) {
  test(`botões não cobrem o conteúdo em ${janela.width}px`, async ({ page }, info) => {
    await page.setViewportSize(janela);
    await prepararAcessoAnonimo(page);
    await page.goto('/acessibilidade');
    await expect(page.getByRole('heading', { name: 'Acessibilidade', level: 1 })).toBeVisible();
    await conferirPagina(page);
    await page.screenshot({ path: info.outputPath(`${janela.width}-botoes.png`) });
  });
}
