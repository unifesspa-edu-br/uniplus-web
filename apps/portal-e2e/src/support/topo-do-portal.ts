import type { Locator, Page } from '@playwright/test';

/** Os mesmos cortes do shell do portal, em `portal-shell.css`. */
const LARGURA_DA_NAVEGACAO_EM_LINHA = 1024;
const LARGURA_QUE_ROLA_SO_O_CONTEUDO = 768;

const larguraDaTela = (page: Page): number =>
  page.viewportSize()?.width ?? LARGURA_DA_NAVEGACAO_EM_LINHA;

export const navegacaoEstaNoMenu = (page: Page): boolean =>
  larguraDaTela(page) < LARGURA_DA_NAVEGACAO_EM_LINHA;

/**
 * O elemento do shell que rola nesta largura. Em tela baixa (até 500 px de altura) quem rola é o
 * documento, e este localizador não serve.
 */
export const areaQueRola = (page: Page): Locator =>
  page.locator(
    larguraDaTela(page) < LARGURA_QUE_ROLA_SO_O_CONTEUDO
      ? '.portal-area-de-rolagem'
      : '.portal-scroll',
  );

export const botaoDoMenu = (page: Page): Locator =>
  page.getByRole('button', { name: 'Abrir menu', exact: true });

export const navegacaoPrincipal = (page: Page): Locator =>
  page.getByRole('navigation', { name: 'Navegação principal' });

/** A navegação principal pronta para o clique, abrindo o menu quando a largura a recolhe. */
export async function abrirNavegacao(page: Page): Promise<Locator> {
  if (navegacaoEstaNoMenu(page)) await botaoDoMenu(page).click();
  return navegacaoPrincipal(page);
}
