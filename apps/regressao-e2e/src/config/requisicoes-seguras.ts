import { higienizarTextoRelatorio } from '../relatorio/mascarar-pii';
import { request, test as base, type Route } from '@playwright/test';
import { carregarConfiguracaoAmbiente, validarHostPermitido } from './ambiente';
import type { AmbienteRegressao } from './tipos';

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
    await route.abort('blockedbyclient');
    return;
  }
  await route.continue();
}

export const test = base.extend<{ higienizarFalhas: void }>({
  higienizarFalhas: [
    async ({ request: _request }, use, testInfo) => {
      await use();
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
