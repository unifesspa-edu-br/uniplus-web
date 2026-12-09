import { expect, test } from '@playwright/test';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { PROCESSO_PUBLICADO_DA_MEDICINA } from '../fixtures/consulta-da-medicina';
import {
  mockarFormularioDoProcesso,
  mockarRecusaDaRemocao,
} from '../support/api-do-formulario-do-processo';
import { keycloakLogin, resetPasswords } from '../support/keycloak-login';
import { irAoPasso } from '../support/navega-passo';

test.beforeAll(async () => {
  await resetPasswords([{ username: 'admin', password: SENHA_DAS_PERSONAS }]);
});

test('anuncia cada recusa igual da remoção', async ({ page }, testInfo) => {
  await mockarFormularioDoProcesso(page);
  await mockarRecusaDaRemocao(page);
  await page.goto('/dashboard');
  await keycloakLogin(page, 'admin', SENHA_DAS_PERSONAS);
  await page.goto(`/processo-seletivo/${PROCESSO_PUBLICADO_DA_MEDICINA.id}`);
  await irAoPasso(page, 'Formulários', testInfo);
  await page.locator('#form-anuncio').evaluate((regiao) => {
    const textos: string[] = [];
    (regiao as HTMLElement & { avisos: string[] }).avisos = textos;
    new MutationObserver(() => {
      if (regiao.textContent) textos.push(regiao.textContent);
    }).observe(regiao, { childList: true, characterData: true, subtree: true });
  });
  for (let i = 0; i < 2; i++) {
    await page.locator('#form-0-remover').click();
    await page.getByRole('dialog').getByRole('button', { name: 'Remover formulário' }).click();
    await expect(page.locator('#form-0-recusa-remocao')).toContainText('A remoção foi recusada.');
    await expect(page.locator('#form-0-recusa-remocao')).not.toHaveAttribute('role', 'alert');
  }
  const visivel = (await page.locator('#form-0-recusa-remocao').innerText()).trim();
  await expect
    .poll(() =>
      page
        .locator('#form-anuncio')
        .evaluate((regiao) => (regiao as HTMLElement & { avisos: string[] }).avisos),
    )
    .toEqual(Array(2).fill(visivel));
});
