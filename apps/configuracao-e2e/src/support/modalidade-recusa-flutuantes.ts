import { expect, type Page, type Route } from '@playwright/test';
import { mockConfiguracaoRuntimeConfig } from './runtime-config';
import { MODALIDADE_AC } from './dados-de-modalidade';

const CABECALHOS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, PUT, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, accept, idempotency-key',
};
const RECUSA = {
  title: 'Nome já utilizado',
  status: 409,
  code: 'uniplus.configuracao.modalidade.nome_ja_existe',
};

async function simularModalidades(page: Page): Promise<void> {
  await page.route(/\/api\/configuracao\/dados-candidato(\?.*)?$/, (rota) =>
    rota.fulfill({ json: [], headers: CABECALHOS }),
  );
  await page.route(/\/api\/configuracao\/modalidades(\?.*)?$/, (rota) =>
    rota.fulfill({ json: [MODALIDADE_AC], headers: CABECALHOS }),
  );
  await page.route(/\/api\/configuracao\/modalidades\/[^/?]+$/, (rota) =>
    rota.fulfill({ json: MODALIDADE_AC, headers: CABECALHOS }),
  );
  await page.route(/\/api\/configuracao\/admin\/modalidades\/[^/?]+$/, responderRecusa);
}

export async function abrirModalidadeRecusada(page: Page): Promise<void> {
  await mockConfiguracaoRuntimeConfig(page);
  await simularModalidades(page);
  await page.goto(`/modalidades/${MODALIDADE_AC.id}`);
  await page.locator('[formcontrolname="nome"]').fill('Modalidade de teste Alfa');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.locator('#cfg-mod-nome-erro')).toContainText('Nome já utilizado');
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
