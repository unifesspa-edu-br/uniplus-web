import { expect, test } from '@playwright/test';
import { conferirAtalhoDeConteudo, mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import { simularApiDasChamadas } from '../support/api-das-chamadas';

test('o atalho para o conteúdo não tira a pessoa da página em que está', async ({ page }) => {
  await mockPermissoesEfetivas(page, [
    'ingresso:chamadas:consultar',
    'ingresso:convocacoes:consultar',
  ]);
  await simularApiDasChamadas(page);
  await page.goto('/chamadas');
  await page.getByRole('link', { name: 'PSR 2027' }).click();
  await page.getByRole('link', { name: '1ª chamada' }).click();
  await page
    .getByRole('navigation', { name: 'Páginas de convocados' })
    .getByRole('button', { name: 'Próximo' })
    .click();
  await expect(page.getByRole('cell', { name: '2027-000102' })).toBeVisible();

  await conferirAtalhoDeConteudo(page);

  await expect(page.getByRole('cell', { name: '2027-000102' })).toBeVisible();
});
