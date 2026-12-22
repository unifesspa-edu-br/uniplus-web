import { expect, test } from '@playwright/test';
import { keycloakLogin, SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { vigiarReferencia } from '../support/vigia-da-referencia';

/**
 * Implantado, o Portal é servido sob `/portal/`: o retorno do login e o recarregamento sem a
 * referência precisam ficar no subcaminho. Basta um link desconhecido, sem cadastrar ninguém.
 */
test('sob /portal/, o convite volta do login e a referência não sai', async ({ page, context }) => {
  const vigia = vigiarReferencia(context);
  const referencia = crypto.randomUUID();

  await page.goto(`assinantes/aceite#referencia=${referencia}`, { waitUntil: 'commit' });
  await keycloakLogin(page, 'betina.neves', SENHA_DAS_PERSONAS, {
    expectRedirectTo: /localhost:4202\/portal\/assinantes\/aceite/,
  });

  await expect(page.getByRole('main')).toContainText('Este convite não está disponível.');
  expect(page.url()).toBe('http://localhost:4202/portal/assinantes/aceite');
  vigia.conferir(referencia);
});
