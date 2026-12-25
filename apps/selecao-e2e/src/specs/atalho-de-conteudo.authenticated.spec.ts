import { expect, test } from '@playwright/test';
import { conferirAtalhoDeConteudo, mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import { CORS_HEADERS } from '../support/api-da-revisao';
import { irAoPasso } from '../support/navega-passo';
import { PERMISSOES_DO_LEANDRO } from '../support/permissoes';
import { responder } from '../support/responder';

test('o atalho para o conteúdo mantém o que foi digitado', async ({ page }, testInfo) => {
  await responder(page, /\/api\//, [], CORS_HEADERS);
  await mockPermissoesEfetivas(page, PERMISSOES_DO_LEANDRO);
  await page.goto('/processo-seletivo/novo');
  await irAoPasso(page, 'Identificação', testInfo);
  const campo = page.getByRole('main').getByRole('textbox').first();
  await campo.fill('Texto ainda não salvo');

  await conferirAtalhoDeConteudo(page);

  await expect(campo).toHaveValue('Texto ainda não salvo');
});
