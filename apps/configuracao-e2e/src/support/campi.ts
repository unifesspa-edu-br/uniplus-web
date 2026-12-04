import { expect, type Page } from '@playwright/test';
import { mockConfiguracaoRuntimeConfig } from './runtime-config';

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, accept, idempotency-key',
};

/** Campi suficientes para `main.page` ultrapassar qualquer viewport testada. */
const CAMPI = Array.from({ length: 40 }, (_, i) => ({
  id: `01960000-0000-7000-0000-0000000${String(i + 100).padStart(5, '0')}`,
  sigla: `CAMP${String(i + 1).padStart(2, '0')}`,
  nome: `Campus de Teste ${i + 1}`,
  codigoEmec: `${1000 + i}`,
  cidade: { nome: 'Marabá', uf: 'PA' },
  endereco: null,
}));

async function mockCampiApi(page: Page): Promise<void> {
  await page.route(/\/api\/configuracao\/campi(\?.*)?$/u, async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: CORS_HEADERS,
      body: JSON.stringify(CAMPI),
    });
  });
}

/** Respostas vazias para qualquer outro endpoint de configuração — evita que uma
 * rota de destino da navegação quebre por falta de mock. */
async function mockConfiguracaoVazia(page: Page): Promise<void> {
  await page.route(/\/api\/(configuracao|geo)\/.*/u, async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: CORS_HEADERS,
      body: '[]',
    });
  });
}

export async function irParaCampi(page: Page): Promise<void> {
  await mockConfiguracaoRuntimeConfig(page);
  // Playwright dá precedência ao handler registrado por último: a rede vazia
  // vem primeiro (fallback), o mock específico de `campi` depois.
  await mockConfiguracaoVazia(page);
  await mockCampiApi(page);
  await page.goto('/campi');
  await expect(page.getByRole('heading', { name: 'Campi', level: 1 })).toBeVisible();
}
