import { higienizarTextoRelatorio } from '../relatorio/mascarar-pii';
import {
  request,
  test as base,
  type Route,
  type PlaywrightWorkerArgs,
  type LaunchOptions,
  type Browser,
} from '@playwright/test';
import { carregarConfiguracaoAmbiente, normalizarAmbiente, validarHostPermitido } from './ambiente';
import { iniciarProxySeguro } from './proxy-seguro';
import type { AmbienteRegressao } from './tipos';
import { ANOTACAO_DESTINO_RECUSADO } from '../relatorio/reporter-regressao';

let recusasDeDestino = 0;

function registrarRecusaDeDestino(): void {
  recusasDeDestino++;
}

export function conferirDestino(url: string, ambiente: AmbienteRegressao): void {
  const destino = new URL(url);
  if (!['http:', 'https:'].includes(destino.protocol)) throw new Error('Protocolo não permitido.');
  validarHostPermitido('Requisição da tela', url, ambiente);
}

export async function protegerRequisicao(route: Route, ambiente: AmbienteRegressao): Promise<void> {
  try {
    const url = route.request().url();
    conferirDestino(url, ambiente);
  } catch {
    registrarRecusaDeDestino();
    await route.abort('blockedbyclient');
    return;
  }
  await route.continue();
}

const argumentosProxySeguro = [
  '--proxy-bypass-list=<-loopback>',
  '--disable-quic',
  '--disable-http2',
  '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
];

function iniciarNavegadorComProxy(
  playwright: PlaywrightWorkerArgs['playwright'],
  launchOptions: LaunchOptions,
  servidor: string,
): Promise<Browser> {
  return playwright.chromium.launch({
    ...launchOptions,
    proxy: { server: servidor },
    args: [...(launchOptions.args ?? []), ...argumentosProxySeguro],
  });
}

async function usarNavegadorComProxy(
  playwright: PlaywrightWorkerArgs['playwright'],
  launchOptions: LaunchOptions,
  servidor: string,
  use: (browser: Browser) => Promise<void>,
): Promise<void> {
  const browser = await iniciarNavegadorComProxy(playwright, launchOptions, servidor);
  try {
    await use(browser);
  } finally {
    await browser.close();
  }
}

export const test = base.extend<{ higienizarFalhas: void }>({
  browser: [
    async ({ playwright, launchOptions }, use, workerInfo) => {
      const ambiente =
        workerInfo.project.name === 'guardas-locais'
          ? 'local'
          : normalizarAmbiente(process.env['REGRESSAO_AMBIENTE']);
      const proxy = await iniciarProxySeguro(ambiente, registrarRecusaDeDestino);
      try {
        await usarNavegadorComProxy(playwright, launchOptions, proxy.servidor, use);
      } finally {
        await proxy.fechar();
      }
    },
    { scope: 'worker' },
  ],
  higienizarFalhas: [
    async ({ request: _request }, use, testInfo) => {
      const recusasIniciais = recusasDeDestino;
      await use();
      if (recusasDeDestino > recusasIniciais) {
        testInfo.annotations.push({ type: ANOTACAO_DESTINO_RECUSADO });
      }
      for (const erro of testInfo.errors) {
        if (erro.message) erro.message = higienizarTextoRelatorio(erro.message);
        if (erro.stack) erro.stack = higienizarTextoRelatorio(erro.stack);
        if (erro.value) erro.value = higienizarTextoRelatorio(erro.value);
      }
    },
    { auto: true },
  ],
  request: async ({ baseURL }, use) => {
    const contexto = await request.newContext({ baseURL, maxRedirects: 0 });
    try {
      await use(contexto);
    } finally {
      await contexto.dispose();
    }
  },
  page: async ({ page, context }, use) => {
    const { ambiente } = carregarConfiguracaoAmbiente();
    await context.route('**/*', (route) => protegerRequisicao(route, ambiente));
    await use(page);
  },
});
