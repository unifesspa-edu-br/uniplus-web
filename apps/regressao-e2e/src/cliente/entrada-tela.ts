import { escapeRegExp, keycloakLogin } from '@uniplus/shared-e2e';
import { expect, type Page } from '@playwright/test';

export const PRAZO_LOGIN_MS = 60000;

type Entrada = { url: string; usuario: string; senha: string; modo: 'portal' | 'modelo' };

export async function entrarPelaTela(page: Page, dados: Entrada): Promise<void> {
  await page.goto(dados.url);
  const campo = page.locator('#username');
  const alternativa =
    dados.modo === 'portal'
      ? page.getByRole('heading', { level: 1, name: /^(Inscrição|Comprovante)/i })
      : page.getByRole('button', { name: /entrar/i }).first();
  const opcoes = dados.modo === 'modelo' ? { timeout: PRAZO_LOGIN_MS } : {};
  await expect(campo.or(alternativa).first()).toBeVisible(opcoes);
  if (dados.modo === 'modelo' && !(await campo.isVisible())) await alternativa.click();
  if (dados.modo === 'modelo' || (await campo.isVisible())) await autenticar(page, dados);
  if (dados.modo === 'portal') await expect(page).toHaveURL(new RegExp(escapeRegExp(dados.url)));
  else if (!page.url().startsWith(dados.url)) await page.goto(dados.url);
}

async function autenticar(page: Page, dados: Entrada): Promise<void> {
  const alvo =
    dados.modo === 'portal'
      ? escapeRegExp(dados.url)
      : `^${escapeRegExp(new URL(dados.url).origin)}/`;
  await keycloakLogin(page, dados.usuario, dados.senha, {
    expectRedirectTo: new RegExp(alvo),
    prazoMs: PRAZO_LOGIN_MS,
  });
}
