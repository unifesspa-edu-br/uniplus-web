import { expect, test, type Page, type Locator } from '@playwright/test';
import { abrirDemonstracao } from '../support/demonstracao-do-texto';
import { termosInstitucionais } from '../support/termos-institucionais';

for (const termo of termosInstitucionais) {
  test(`${termo.nome}: estrutura e navegação pelo teclado`, async ({ page }) => {
    await abrirDemonstracao(page, termo.texto);
    const conteudo = page.locator('ui-texto-formatado');
    await expect(conteudo).toMatchAriaSnapshot({ name: 'estrutura.aria.yml' });
    const alvos = conteudo.locator('a[href], .texto-formatado__tabela[tabindex="0"]');
    await conferirNavegacao(page, alvos);
  });
}

async function focarPrimeiroAlvo(page: Page, alvo: Locator): Promise<void> {
  for (
    let tentativa = 0;
    tentativa < 100 && !(await alvo.evaluate((el) => el === document.activeElement));
    tentativa++
  ) {
    await page.keyboard.press('Tab');
  }
}

async function conferirNavegacao(page: Page, alvos: Locator): Promise<void> {
  expect(await alvos.count()).toBeGreaterThan(1);
  await focarPrimeiroAlvo(page, alvos.first());
  await expect(alvos.first()).toBeFocused();
  for (let indice = 0; indice < (await alvos.count()); indice++) {
    const alvo = alvos.nth(indice);
    await expect(alvo).toBeFocused();
    expect(await alvo.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe('none');
    await page.keyboard.press('Tab');
  }
  await expect(alvos.last()).not.toBeFocused();
}
