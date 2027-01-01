import { expect, type Locator, type Page } from '@playwright/test';
import { noComeco, rolarAteOFim } from './atalho-de-conteudo';

const COM_O_MENU_RECOLHIDO = { width: 800, height: 900 };
const COM_A_NAVEGACAO_A_VISTA = { width: 1280, height: 900 };

const menuAberto = (page: Page): Locator =>
  page.getByRole('dialog', { name: 'Menu de navegação', exact: true });

/** O botão recebe o foco antes de o menu aparecer: o Esc só fecha o menu que já está à vista. */
async function fecharComEscDepoisDeAberto(page: Page, antesDoEsc?: () => Promise<void>) {
  await expect(menuAberto(page)).toBeVisible();
  await antesDoEsc?.();
  await page.keyboard.press('Escape');
  await expect(menuAberto(page)).toBeHidden();
}

/**
 * No Safari e no iOS o toque não dá o foco ao botão: o clique aqui é disparado sem movê-lo, com o
 * foco em outro controle, a quem o diálogo o devolveria ao fechar.
 */
async function conferirAVoltaAoBotao(page: Page, botao: Locator): Promise<void> {
  await page.getByRole('link', { name: 'Ir para o conteúdo principal' }).focus();
  await botao.dispatchEvent('click');
  await fecharComEscDepoisDeAberto(page);
  await expect(botao).toBeFocused();
}

async function conferirAIdaAoConteudo(page: Page, botao: Locator): Promise<void> {
  const conteudo = page.getByRole('main');
  await botao.click();
  await fecharComEscDepoisDeAberto(page, async () => {
    await rolarAteOFim(conteudo);
    await page.setViewportSize(COM_A_NAVEGACAO_A_VISTA);
  });
  await expect(conteudo).toBeFocused();
  await expect.poll(() => noComeco(conteudo)).toBe(true);
}

/**
 * Fecha o menu de navegação com o botão dele à vista e depois de a tela alargar, e confere onde o
 * foco fica: no botão no primeiro caso, no começo do conteúdo no segundo (WCAG 2.4.3).
 */
export async function conferirFocoAoFecharOMenu(page: Page): Promise<void> {
  await page.setViewportSize(COM_O_MENU_RECOLHIDO);
  const botao = page.getByRole('button', { name: 'Abrir menu', exact: true });
  await conferirAVoltaAoBotao(page, botao);
  await conferirAIdaAoConteudo(page, botao);
}
