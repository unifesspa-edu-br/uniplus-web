import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';

const EMISSOR = 'http://localhost:8080/realms/unifesspa';
const TEMAS = ['light', 'dark', 'contrast', 'auto'] as const;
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
  await prepararAutenticacao(page);
}

async function prepararAutenticacao(page: Page): Promise<void> {
  await page.route(`${EMISSOR}/protocol/openid-connect/3p-cookies/step1.html`, (rota) =>
    rota.fulfill({
      contentType: 'text/html',
      body: '<script>parent.postMessage("supported", "*");</script>',
    }),
  );
  await page.route(`${EMISSOR}/protocol/openid-connect/auth?*`, (rota) => {
    const url = new URL(rota.request().url());
    const destino = `${url.searchParams.get('redirect_uri')}#error=login_required&state=${url.searchParams.get('state')}`;
    return rota.fulfill({ status: 302, headers: { location: destino } });
  });
}

async function focarPorTeclado(page: Page, botao: Locator): Promise<void> {
  for (let indice = 0; indice < 40; indice++) {
    await page.keyboard.press('Tab');
    if (await botao.evaluate((elemento) => elemento === document.activeElement)) return;
  }
  throw new Error('O botão do VLibras não recebeu foco em 40 teclas Tab');
}

// O plugin anima as propriedades do botão: o contorno só vale depois da transição.
async function conferirIndicador(botao: Locator): Promise<void> {
  await expect(async () => {
    const indicador = await lerIndicador(botao);
    expect(indicador[0]).not.toBe('none');
    expect(indicador[1]).toBe(indicador[3]);
    expect(indicador[2]).toBe(indicador[4]);
  }).toPass({ timeout: 5000 });
}

async function lerIndicador(botao: Locator): Promise<string[]> {
  return botao.evaluate((elemento) => {
    const auxiliar = document.createElement('span');
    auxiliar.style.outline = 'var(--focus-ring-width) solid var(--focus-ring-color)';
    elemento.appendChild(auxiliar);
    const esperado = getComputedStyle(auxiliar);
    const atual = getComputedStyle(elemento);
    const valores = [atual.outlineStyle, atual.outlineWidth, atual.outlineColor];
    valores.push(esperado.outlineWidth, esperado.outlineColor);
    auxiliar.remove();
    return valores;
  });
}

async function registrarBotao(
  page: Page,
  botao: Locator,
  info: TestInfo,
  tema: string,
): Promise<void> {
  const caixa = await botao.boundingBox();
  const janela = page.viewportSize();
  if (!caixa || !janela) throw new Error('Não foi possível localizar o botão no viewport');
  await page.screenshot({
    path: info.outputPath(`foco-${tema}.png`),
    clip: recorte(caixa, janela),
  });
}

function recorte(
  caixa: { x: number; y: number; width: number; height: number },
  janela: { width: number; height: number },
) {
  const x = Math.max(0, caixa.x - 12);
  const y = Math.max(0, caixa.y - 12);
  return {
    x,
    y,
    width: Math.min(janela.width, caixa.x + caixa.width + 12) - x,
    height: Math.min(janela.height, caixa.y + caixa.height + 12) - y,
  };
}

for (const tema of TEMAS) {
  test(`foco do VLibras acompanha o tema ${tema}`, async ({ page }, info) => {
    await prepararAcessoAnonimo(page);
    await page.goto('/acessibilidade');
    await expect(page.getByRole('heading', { name: 'Acessibilidade', level: 1 })).toBeVisible();
    const botao = page.locator('[vw-access-button]');
    await expect(botao.locator('img').first()).toBeVisible();
    await page.evaluate((valor) => {
      document.documentElement.dataset['theme'] = valor;
    }, tema);
    await focarPorTeclado(page, botao);
    await expect(botao).toBeInViewport({ ratio: 1 });
    await conferirIndicador(botao);
    await registrarBotao(page, botao, info, tema);
  });
}
