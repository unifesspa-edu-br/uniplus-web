import { expect, test } from '@playwright/test';
import { conferirAtalhoDeConteudo, mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import { mockApiDeAcesso } from '../support/api-de-acesso';
import { mockConfiguracaoRuntimeConfig } from '../support/runtime-config';

test('o atalho para o conteúdo mantém o que foi digitado', async ({ page }) => {
  await mockConfiguracaoRuntimeConfig(page);
  await mockApiDeAcesso(page);
  await mockPermissoesEfetivas(page, []);
  await page.goto('/acessos/pedidos/novo');
  const campo = page.getByLabel('Justificativa');
  await campo.fill('Texto ainda não salvo');

  await conferirAtalhoDeConteudo(page);

  await expect(campo).toHaveValue('Texto ainda não salvo');
});
