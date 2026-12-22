import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { keycloakLogin, runAxeWcagAA, SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { cadastrarAssinante, type CadastroComConvite } from '../support/cadastro-de-assinante';
import { registrarHistorico } from '../support/historico-da-aba';
import { vigiarReferencia } from '../support/vigia-da-referencia';

/** Cada navegador convida uma pessoa: o aceite só acontece uma vez por cadastro. */
const CONVIDADAS = {
  chromium: 'helena.rezende',
  firefox: 'manoel.aparicio',
  webkit: 'isabella.figueiredo',
} as const;
const OUTRA_PESSOA = 'betina.neves';
const ROTA = '/assinantes/aceite';
const INDISPONIVEL = 'Este convite não está disponível.';
const BOTAO = 'Aceitar o papel de assinante';
const CHAVE = 'uniplus.portal.convite-de-assinante';

test.describe.configure({ mode: 'serial' });

let cadastro: CadastroComConvite;

test.beforeAll(async ({ browserName }) => {
  test.setTimeout(240_000);
  // As unidades são as que o roteiro do processo de teste cria.
  cadastro = await cadastrarAssinante(CONVIDADAS[browserName], 'CEPS');
});

async function abrirSemSessao(page: Page, username: string): Promise<void> {
  // O Portal recarrega a página no endereço limpo, então esperar o carregamento dela falharia.
  await page.goto(`${ROTA}#referencia=${cadastro.referencia}`, { waitUntil: 'commit' });
  await keycloakLogin(page, username, SENHA_DAS_PERSONAS, {
    expectRedirectTo: /\/assinantes\/aceite/,
  });
}

async function esperarConvite(page: Page, unidade = cadastro.unidade): Promise<void> {
  await expect(page.getByRole('button', { name: BOTAO })).toBeVisible();
  await expect(page.getByRole('main')).toContainText(cadastro.pessoa.nome);
  await expect(page.getByRole('main')).toContainText(`A unidade ${unidade} cadastrou você`);
}

async function colarLink(page: Page, referencia: string): Promise<void> {
  await page.evaluate((valor) => {
    window.location.hash = `referencia=${valor}`;
  }, referencia);
}

const guardada = (page: Page): Promise<string | null> =>
  page.evaluate((chave) => window.sessionStorage.getItem(chave), CHAVE);

/** Sem cookie de terceiros, a verificação de sessão ao iniciar redireciona a página inteira. */
async function bloquearCookieDeTerceiros(contexto: BrowserContext): Promise<void> {
  await contexto.route(/\/openid-connect\/3p-cookies\/step1\.html/, (rota) =>
    rota.fulfill({
      contentType: 'text/html',
      body: "<script>parent.postMessage('unsupported', '*')</script>",
    }),
  );
}

const sobraHorizontal = (page: Page): Promise<number> =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Chega ao botão só com o teclado e confere que o foco fica visível. */
async function percorrerComTabAte(page: Page, nome: string): Promise<void> {
  const botao = page.getByRole('button', { name: nome });
  await page.getByRole('heading', { level: 1 }).focus();
  await expect(async () => {
    await page.keyboard.press('Tab');
    await expect(botao).toBeFocused({ timeout: 100 });
  }).toPass({ intervals: [0], timeout: 20_000 });
  const contorno = await botao.evaluate((elemento) => {
    const estilo = window.getComputedStyle(elemento);
    return `${estilo.outlineStyle} ${estilo.boxShadow}`;
  });
  expect(contorno).not.toBe('none none');
}

/** Segura o aceite até a tela em envio ser conferida. */
async function conferirDuranteOEnvio(page: Page): Promise<() => void> {
  let liberar = (): void => undefined;
  const espera = new Promise<void>((resolve) => (liberar = resolve));
  await page.route(
    '**/convites-de-assinante/aceite',
    async (rota) => {
      await espera;
      await rota.continue();
    },
    { times: 1 },
  );
  return liberar;
}

const VERIFICACOES_DE_SESSAO = [
  { modo: 'com cookie de terceiros', redireciona: false, preparar: () => Promise.resolve() },
  { modo: 'sem cookie de terceiros', redireciona: true, preparar: bloquearCookieDeTerceiros },
];

/** Os endereços para onde a página inteira foi, sem contar os quadros internos. */
function acompanharNavegacoes(page: Page): string[] {
  const enderecos: string[] = [];
  page.on('request', (pedido) => {
    const daPagina = pedido.isNavigationRequest() && pedido.frame() === page.mainFrame();
    enderecos.push(...(daPagina ? [pedido.url()] : []));
  });
  return enderecos;
}

for (const { modo, redireciona, preparar } of VERIFICACOES_DE_SESSAO) {
  test(`sem sessão, ${modo}: volta ao convite e a referência não sai`, async ({
    page,
    context,
    browserName,
  }) => {
    const vigia = vigiarReferencia(context);
    const navegacoes = acompanharNavegacoes(page);
    const historico = await registrarHistorico(page);
    await preparar(context);

    await abrirSemSessao(page, CONVIDADAS[browserName]);

    await esperarConvite(page);
    expect(page.url()).not.toContain(cadastro.referencia);
    expect(navegacoes.some((url) => url.includes('prompt=none'))).toBe(redireciona);
    await historico.conferirEntradasAnteriores(cadastro.referencia);
    vigia.conferir(cadastro.referencia);
  });
}

test('com a conta de outra pessoa, não mostra o convite nem a causa', async ({ page, context }) => {
  const vigia = vigiarReferencia(context);

  await abrirSemSessao(page, OUTRA_PESSOA);

  await expect(page.getByRole('main')).toContainText(INDISPONIVEL);
  await expect(page.getByRole('main')).not.toContainText(cadastro.pessoa.nome);
  await expect(page.getByRole('main')).not.toContainText(cadastro.unidade);
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  expect(await guardada(page)).toBeNull();
  vigia.conferir(cadastro.referencia);
});

test('um link colado na mesma aba sai do endereço e troca o convite', async ({
  page,
  context,
  browserName,
}) => {
  const vigia = vigiarReferencia(context);
  const historico = await registrarHistorico(page);
  await abrirSemSessao(page, CONVIDADAS[browserName]);
  await esperarConvite(page);
  const desconhecida = crypto.randomUUID();

  await colarLink(page, desconhecida);
  await expect(page.getByRole('main')).toContainText(INDISPONIVEL);
  await colarLink(page, cadastro.referencia);
  await esperarConvite(page);

  expect(page.url()).not.toContain('referencia');
  await historico.conferirEntradasAnteriores(cadastro.referencia);
  vigia.conferir(cadastro.referencia);
  vigia.conferir(desconhecida);
});

test('com o armazenamento da aba bloqueado, pede para abrir o link de novo', async ({
  page,
  context,
  browserName,
}) => {
  const vigia = vigiarReferencia(context);
  await page.addInitScript(() => {
    Object.defineProperty(window, 'sessionStorage', {
      get: () => {
        throw new DOMException('bloqueado', 'SecurityError');
      },
    });
  });

  await abrirSemSessao(page, CONVIDADAS[browserName]);
  await expect(page.getByRole('main')).toContainText('Abra de novo o link recebido por e-mail.');
  await colarLink(page, cadastro.referencia);

  await esperarConvite(page);
  expect(page.url()).not.toContain(cadastro.referencia);
  // Sem onde guardar, a página não recarrega, e o aviso do navegador cita o endereço de carga.
  vigia.conferirPedidos(cadastro.referencia);
});

test('a tela do convite cumpre a acessibilidade: temas, zoom, 320 px e teclado', async ({
  page,
  browserName,
}) => {
  await abrirSemSessao(page, CONVIDADAS[browserName]);
  await esperarConvite(page);

  for (const [theme, contrast] of [
    ['light', false],
    ['dark', false],
    ['auto', true],
  ] as const) {
    await page.evaluate(
      (valor) => window.localStorage.setItem('uniplus.a11y', JSON.stringify(valor)),
      { theme, contrast, fontMode: 'default' },
    );
    await page.reload();
    await esperarConvite(page);
    await runAxeWcagAA(page);
  }

  // 640 px equivalem a 1280 px com zoom de 200%; 320 px é o limite do reflow.
  for (const width of [640, 320]) {
    await page.setViewportSize({ width, height: 720 });
    expect(await sobraHorizontal(page)).toBeLessThanOrEqual(0);
  }
  await percorrerComTabAte(page, BOTAO);
});

test('falha de rede e mudança da unidade pedem novo aceite, e o aceite conclui', async ({
  page,
  context,
  browserName,
}) => {
  const vigia = vigiarReferencia(context);
  const enviados: string[] = [];
  page.on('request', (pedido) => {
    if (pedido.method() === 'POST' && pedido.url().endsWith('/aceite')) {
      enviados.push(pedido.url());
    }
  });
  await abrirSemSessao(page, CONVIDADAS[browserName]);
  await esperarConvite(page);
  const botao = page.getByRole('button', { name: BOTAO });

  await page.route('**/convites-de-assinante/aceite', (rota) => rota.abort(), { times: 1 });
  await botao.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toContainText('Não foi possível concluir');
  expect(await guardada(page)).toBe(cadastro.referencia);
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await esperarConvite(page);

  await cadastro.transferirPara('IESB');
  await botao.click();
  await expect(page.getByRole('main')).toContainText('Os dados do convite mudaram.');
  await expect(page.getByRole('main')).not.toContainText(`A unidade ${cadastro.unidade} `);
  expect(enviados).toHaveLength(2);
  const liberar = await conferirDuranteOEnvio(page);
  await botao.focus();
  await page.keyboard.press('Enter');
  await expect(botao).toHaveAttribute('aria-disabled', 'true');
  await expect(botao).toBeFocused();
  await expect(page.getByRole('status').filter({ hasText: 'Enviando o aceite.' })).toHaveCount(1);
  await page.keyboard.press('Enter');
  expect(enviados).toHaveLength(3);
  liberar();

  await expect(page.getByRole('main')).toContainText('Aceite registrado.');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  expect(await guardada(page)).toBeNull();
  await colarLink(page, cadastro.referencia);
  await expect(page.getByRole('main')).toContainText(INDISPONIVEL);
  vigia.conferir(cadastro.referencia);
});
