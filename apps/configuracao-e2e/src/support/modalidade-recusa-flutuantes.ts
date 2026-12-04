import { expect, type Page, type Route } from '@playwright/test';
import { mockConfiguracaoRuntimeConfig } from './runtime-config';

const CABECALHOS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, accept, idempotency-key',
};
const RECUSA = {
  title: 'Nome já utilizado',
  status: 409,
  code: 'uniplus.configuracao.modalidade.nome_ja_existe',
};

export async function abrirModalidadeRecusada(page: Page): Promise<void> {
  await mockConfiguracaoRuntimeConfig(page);
  await page.route(/\/api\/configuracao\/dados-candidato(\?.*)?$/, (rota) =>
    rota.fulfill({ json: [], headers: CABECALHOS }),
  );
  await page.route(/\/api\/configuracao\/modalidades(\?.*)?$/, (rota) =>
    rota.fulfill({ json: [], headers: CABECALHOS }),
  );
  await page.route(/\/api\/configuracao\/admin\/modalidades$/, responderRecusa);
  await page.goto('/modalidades/novo');
  await page.locator('[formcontrolname="codigo"]').fill('NOVA');
  await page.locator('[formcontrolname="nome"]').fill('Modalidade de teste Alfa');
  await page.getByRole('button', { name: 'Criar modalidade' }).click();
  await expect(page.locator('#cfg-mod-nome-erro')).toContainText('Já existe uma modalidade ativa');
}

async function responderRecusa(rota: Route): Promise<void> {
  if (rota.request().method() === 'OPTIONS') {
    await rota.fulfill({ status: 204, headers: CABECALHOS });
    return;
  }
  await rota.fulfill({
    status: 409,
    headers: CABECALHOS,
    contentType: 'application/problem+json',
    json: RECUSA,
  });
}
