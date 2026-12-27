import { expect, type Locator, type Page } from '@playwright/test';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { keycloakLogin } from './keycloak-login';

// Login e primeira carga são mais lentos que o resto quando vários casos entram ao mesmo tempo.
const PRAZO_DA_ENTRADA_MS = 30_000;

export async function abrirInscricoes(page: Page): Promise<void> {
  await page.goto('/inscricao');
  const entrada = page.locator('#kc-login');
  const saudacao = page.getByRole('heading', { name: /^Olá, / });
  await expect(entrada.or(saudacao)).toBeVisible({ timeout: PRAZO_DA_ENTRADA_MS });
  if (await entrada.isVisible()) {
    await keycloakLogin(page, 'betina.neves', SENHA_DAS_PERSONAS, {
      expectRedirectTo: /\/inscricao$/,
      prazoMs: PRAZO_DA_ENTRADA_MS,
    });
  }
  await expect(saudacao).toBeVisible({ timeout: PRAZO_DA_ENTRADA_MS });
}
export async function conferirTextoProtegido(page: Page, texto: string): Promise<void> {
  const dados = await page.evaluate(() =>
    JSON.stringify([location.href, history.state, { ...localStorage }, { ...sessionStorage }]),
  );
  expect(decodeURIComponent(dados)).not.toContain(texto);
}
export async function tabularAte(page: Page, alvo: Locator): Promise<void> {
  for (
    let passos = 0;
    passos < 120 && !(await alvo.evaluate((elemento) => elemento === document.activeElement));
    passos++
  ) {
    await page.keyboard.press('Tab');
  }
  await expect(alvo).toBeFocused();
}
export async function abrirFormulario(page: Page): Promise<void> {
  await abrirInscricoes(page);
  await page.getByRole('link', { name: /^Ver recursos ?: Processo de teste$/ }).click();
  await page.getByRole('link', { name: /^Apresentar recurso ?: .+$/ }).click();
  await page.getByRole('checkbox', { name: 'Classificação (Resultado Final)' }).check();
}
