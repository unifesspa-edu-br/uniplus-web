import { expect, test } from '@playwright/test';
import { conferirFocoAoFecharOMenu, mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import { simularApiDasChamadas } from '../support/api-das-chamadas';

test('fechar o menu não deixa o foco sem lugar, mesmo com a tela alargada', async ({ page }) => {
  await mockPermissoesEfetivas(page, ['ingresso:chamadas:consultar']);
  await simularApiDasChamadas(page);
  await page.goto('/chamadas');

  const endereco = page.url();

  await conferirFocoAoFecharOMenu(page);

  await expect(page).toHaveURL(endereco);
});
