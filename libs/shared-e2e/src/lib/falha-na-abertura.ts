import { expect, type Locator, type Page, type Route } from '@playwright/test';
import { runAxeWcagAA } from './a11y';
import { horizontalOverflow } from './a11y-reflow';

export const TITULO_DO_AVISO_DE_ABERTURA = 'Não foi possível abrir o sistema';
export const TEXTO_DO_AVISO_DE_ABERTURA =
  'Verifique sua conexão com a internet e recarregue a página. Se o aviso continuar, tente de novo mais tarde.';
export const ROTULO_DO_BOTAO_RECARREGAR = 'Recarregar';
export const SELETOR_DO_AVISO = '#aviso-de-abertura';

const ESPERA_DO_APLICATIVO_MS = 20_000;
const ENDERECO_DA_CONFIGURACAO = /\/assets\/runtime-config\.json(\?.*)?$/;
const ENDERECO_DO_CODIGO_INICIAL = /\/main(-[A-Z0-9]+)?\.js(\?.*)?$/;
const ENDERECO_DO_SCRIPT_DE_ABERTURA = /\/assets\/acompanhar-abertura\.js(\?.*)?$/;
const ENDERECOS_OIDC = '**/protocol/openid-connect/**';
const ENDERECO_DE_AUTORIZACAO = '**/realms/unifesspa/protocol/openid-connect/auth?*';
const CONFIGURACAO_FICTICIA = {
  apiUrl: 'https://api.ficticia.invalid',
  oidc: {
    issuerUrl: 'https://login.ficticio.invalid/realms/unifesspa',
    clientId: 'aplicativo-ficticio',
    antecedenciaDaRenovacaoEmSegundos: 60,
    periodoMaximoDaSessaoEmSegundos: 86400,
  },
};

export const RUNTIME_CONFIG_QUEBRADA = '{';
export const RUNTIME_CONFIG_COM_PLACEHOLDER = JSON.stringify({
  apiUrl: 'https://api.ficticia.invalid',
  oidc: {
    issuerUrl: 'https://login.ficticio.invalid/realms/PLACEHOLDER_unifesspa',
    clientId: 'aplicativo-ficticio',
    antecedenciaDaRenovacaoEmSegundos: 60,
    periodoMaximoDaSessaoEmSegundos: 86400,
  },
});
export const RUNTIME_CONFIG_SEM_API_URL = JSON.stringify({
  oidc: CONFIGURACAO_FICTICIA.oidc,
});

export type RecursoDaAbertura = 'script' | 'codigo-inicial' | 'configuracao';

const PADROES_DO_RECURSO: Readonly<Record<RecursoDaAbertura, RegExp>> = {
  script: ENDERECO_DO_SCRIPT_DE_ABERTURA,
  'codigo-inicial': ENDERECO_DO_CODIGO_INICIAL,
  configuracao: ENDERECO_DA_CONFIGURACAO,
};

export interface PedidoRetido {
  readonly alcancado: Promise<void>;
  soltar(): Promise<void>;
}

class ArquivoRetido implements PedidoRetido {
  readonly alcancado: Promise<void>;
  private readonly aoAlcancar: () => void;
  private readonly liberacao: Promise<void>;
  private readonly aoLiberar: () => void;
  private readonly fim: Promise<void>;
  private readonly aoTerminar: () => void;

  constructor() {
    [this.alcancado, this.aoAlcancar] = portao();
    [this.liberacao, this.aoLiberar] = portao();
    [this.fim, this.aoTerminar] = portao();
  }

  async reter(rota: Route): Promise<void> {
    this.aoAlcancar();
    await this.liberacao;
    await rota.continue();
    this.aoTerminar();
  }

  async soltar(): Promise<void> {
    this.aoLiberar();
    await this.fim;
  }
}

function portao(): readonly [Promise<void>, () => void] {
  let abrir = (): void => undefined;
  const fechado = new Promise<void>((resolver) => {
    abrir = resolver;
  });
  return [fechado, abrir] as const;
}

function responderSemSessao(rota: Route): Promise<void> {
  const url = new URL(rota.request().url());
  const retorno =
    `${url.searchParams.get('redirect_uri')}#error=login_required` +
    `&state=${url.searchParams.get('state')}`;
  return rota.fulfill({
    contentType: 'text/html',
    body: `<script>location.replace(${JSON.stringify(retorno)});</script>`,
  });
}

async function simularAcessoOidc(page: Page): Promise<void> {
  await page.route(ENDERECOS_OIDC, (rota) => rota.fulfill({ status: 204 }));
  await page.route(ENDERECO_DE_AUTORIZACAO, responderSemSessao);
}

async function entregarConfiguracaoValida(page: Page): Promise<void> {
  await page.route(ENDERECO_DA_CONFIGURACAO, (rota) =>
    rota.fulfill({ json: CONFIGURACAO_FICTICIA }),
  );
}

export async function simularAberturaValida(page: Page): Promise<void> {
  await simularAcessoOidc(page);
  await entregarConfiguracaoValida(page);
  await page.route('**/api/**', (rota) => rota.abort('connectionrefused'));
}

export async function falharRuntimeConfig(page: Page, modo: 'abortar' | '503'): Promise<void> {
  await page.route(ENDERECO_DA_CONFIGURACAO, (rota) =>
    modo === 'abortar' ? rota.abort() : rota.fulfill({ status: 503 }),
  );
}

export async function responderRuntimeConfig(page: Page, corpo: string): Promise<void> {
  await page.route(ENDERECO_DA_CONFIGURACAO, (rota) =>
    rota.fulfill({ status: 200, contentType: 'application/json', body: corpo }),
  );
}

export async function segurarArquivo(page: Page, padrao: RegExp): Promise<PedidoRetido> {
  const retido = new ArquivoRetido();
  await page.route(padrao, (rota) => retido.reter(rota));
  return retido;
}

export async function reterRecursoDaAbertura(
  page: Page,
  recurso: RecursoDaAbertura,
): Promise<PedidoRetido> {
  await simularAcessoOidc(page);
  await page.route('**/api/**', (rota) => rota.abort('connectionrefused'));
  if (recurso !== 'configuracao') await entregarConfiguracaoValida(page);
  return segurarArquivo(page, PADROES_DO_RECURSO[recurso]);
}

export interface CorteDeDownloads {
  cortes(): number;
  religar(): Promise<void>;
}

export async function cortarCodigoInicial(
  page: Page,
  resposta: 'abortar' | '404' = 'abortar',
): Promise<CorteDeDownloads> {
  let cortes = 0;
  const responder = (rota: Route): Promise<void> => {
    cortes++;
    return resposta === '404' ? rota.fulfill({ status: 404 }) : rota.abort();
  };
  await page.route(ENDERECO_DO_CODIGO_INICIAL, responder);
  return {
    cortes: () => cortes,
    religar: () => page.unroute(ENDERECO_DO_CODIGO_INICIAL, responder),
  };
}

export async function cortarTudoMenosDocumento(page: Page): Promise<void> {
  await page.route('**/*', (rota) =>
    rota.request().resourceType() === 'document' ? rota.continue() : rota.abort(),
  );
}

export interface PedidosDeDocumento {
  total(): number;
  enderecos(): readonly string[];
}

export function contarPedidosDeDocumento(page: Page): PedidosDeDocumento {
  const enderecos: string[] = [];
  page.on('request', (pedido) => {
    const documento = pedido.resourceType() === 'document';
    if (documento && pedido.frame() === page.mainFrame()) enderecos.push(pedido.url());
  });
  return { total: () => enderecos.length, enderecos: () => enderecos };
}

export function contarPedidosDaApi(page: Page): () => number {
  let total = 0;
  page.on('request', (pedido) => {
    if (new URL(pedido.url()).pathname.startsWith('/api/')) total++;
  });
  return () => total;
}

interface JanelaComRegistro extends Window {
  __uniplusRegistrarFalhaNaAbertura?: () => Promise<void>;
}

export async function registrarFalhasNaAbertura(page: Page): Promise<() => Promise<number>> {
  let falhas = 0;
  await page.exposeFunction('__uniplusRegistrarFalhaNaAbertura', () => {
    falhas++;
  });
  await page.addInitScript(() => {
    document.addEventListener('uniplus:falha-na-abertura', () => {
      const janela = window as JanelaComRegistro;
      void janela.__uniplusRegistrarFalhaNaAbertura?.();
    });
  });
  return () => Promise.resolve(falhas);
}

export function botaoRecarregar(page: Page): Locator {
  return page.getByRole('button', { name: ROTULO_DO_BOTAO_RECARREGAR, exact: true });
}

export async function esperarAvisoDeAbertura(page: Page): Promise<void> {
  await expect(page.locator(SELETOR_DO_AVISO)).toBeVisible();
  await expect(page.locator('#titulo-do-aviso-de-abertura')).toHaveText(
    TITULO_DO_AVISO_DE_ABERTURA,
  );
  await expect(page.locator('#texto-do-aviso-de-abertura')).toHaveText(TEXTO_DO_AVISO_DE_ABERTURA);
  await expect(botaoRecarregar(page)).toHaveText(ROTULO_DO_BOTAO_RECARREGAR);
}

export async function esperarAvisoAusente(page: Page, recurso: RecursoDaAbertura): Promise<void> {
  const aviso = page.locator(SELETOR_DO_AVISO);
  if (recurso === 'script') {
    await expect(aviso).toHaveCount(0);
    return;
  }
  await expect(aviso).toBeAttached();
  await expect(aviso).toBeHidden();
}

export async function esperarAplicativoAberto(page: Page, raiz: string): Promise<void> {
  const conteudo = page.locator(`${raiz} > :not(#aviso-de-abertura)`).first();
  await expect(conteudo).toBeAttached({ timeout: ESPERA_DO_APLICATIVO_MS });
}

function aplicarTema(page: Page, tema: string): Promise<void> {
  return page.evaluate((valor) => {
    document.documentElement.setAttribute('data-theme', valor);
  }, tema);
}

export async function conferirAvisoAcessivel(
  page: Page,
  tema: 'light' | 'dark',
  semCss = false,
): Promise<void> {
  await page.setViewportSize({ width: 320, height: 720 });
  await cortarCodigoInicial(page);
  if (semCss) await page.route(/\.css(\?.*)?$/, (rota) => rota.abort());
  await page.goto('./');
  await esperarAvisoDeAbertura(page);
  await aplicarTema(page, tema);
  const { violations } = await runAxeWcagAA(page);
  expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
  expect(await horizontalOverflow(page)).toEqual([]);
}
