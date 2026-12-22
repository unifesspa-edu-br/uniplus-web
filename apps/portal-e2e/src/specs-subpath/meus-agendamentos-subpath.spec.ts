import { expect, test } from '@playwright/test';
import { keycloakLogin, SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';

/** O endereço público da página, com o portal servido sob `/portal/` (o `baseURL`). */
for (const caminho of ['meus-agendamentos', 'meus-agendamentos/']) {
  test(`sob /portal/, ${caminho} passa pelo login e volta à mesma página`, async ({ page }) => {
    await page.goto(caminho);
    await keycloakLogin(page, 'betina.neves', SENHA_DAS_PERSONAS, {
      expectRedirectTo: /\/portal\/meus-agendamentos/,
    });

    const titulo = page.getByRole('heading', { level: 1, name: 'Meus agendamentos' });
    await expect(titulo).toBeVisible();
    await expect(page).toHaveURL('meus-agendamentos');

    await page.reload();
    await expect(titulo).toBeVisible();
    await expect(page).toHaveURL('meus-agendamentos');
  });
}
