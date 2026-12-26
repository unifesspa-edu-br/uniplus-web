import { expect, type Locator, type Page } from '@playwright/test';
import { noComeco, rolarAteOFim } from './atalho-de-conteudo';

const COM_O_MENU_RECOLHIDO = { width: 800, height: 900 };
const COM_A_NAVEGACAO_A_VISTA = { width: 1280, height: 900 };

/**
 * No Safari e no iOS o toque não dá o foco ao botão: o clique aqui é disparado sem movê-lo, com o
 * foco em outro controle, a quem o diálogo o devolveria ao fechar.
 */
async function conferirAVoltaAoBotao(page: Page, botao: Locator): Promise<void> {
  await page.getByRole('link', { name: 'Ir para o conteúdo principal' }).focus();
  await botao.dispatchEvent('click');
  await page.keyboard.press('Escape');
  await expect(botao).toBeFocused();
}

async function conferirAIdaAoConteudo(page: Page, botao: Locator): Promise<void> {
  const conteudo = page.getByRole('main');
  await botao.click();
  await rolarAteOFim(conteudo);
  await page.setViewportSize(COM_A_NAVEGACAO_A_VISTA);
  await page.keyboard.press('Escape');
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
