import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Passos com o VLibras real, servido pela própria aplicação. O painel flutua sobre a página, à
 * direita e no meio da altura: o teste que clica em botão da página precisa de uma tela em que
 * o painel não o cubra.
 */

const SERVICOS_EXTERNOS = /^https:\/\/[^/]*\.vlibras\.gov\.br\//;
const ARQUIVO_DO_PLUGIN = /\/(vlibras-plugin(\.chunk)?\.js(\?.*)?)$/;
/** O avatar é carregado pelo navegador e pode levar dezenas de segundos sem aceleração gráfica. */
const PRAZO_DO_AVATAR_MS = 90_000;

interface NavegadorComPlugin {
  plugin: { translate: (texto: string) => void };
  textosEnviadosParaTraducao: string[];
}

/**
 * Bloqueia os serviços de tradução e de dicionário, para o teste não enviar texto para fora nem
 * depender da rede, e marca o tutorial como dispensado: a caixa dele cobre parte da página.
 */
export async function prepararVlibras(page: Page): Promise<void> {
  await page.route(SERVICOS_EXTERNOS, (rota) => rota.abort());
  await page.addInitScript(() => localStorage.setItem('@vp-guide', 'false'));
}

/** Os arquivos do plugin que o navegador pediu, com o número da versão da URL. */
export function acompanharArquivosDoVlibras(page: Page): string[] {
  const arquivos: string[] = [];
  page.on('request', (pedido) => {
    const arquivo = ARQUIVO_DO_PLUGIN.exec(pedido.url())?.[1];
    if (arquivo) arquivos.push(arquivo);
  });
  return arquivos;
}

/**
 * O plugin só passa a capturar cliques depois que o avatar carrega. O realce ao passar o mouse
 * em um texto mostra que a captura está ligada.
 */
export async function abrirVlibras(page: Page, texto: Locator): Promise<void> {
  await page.locator('[vw-access-button]').click();
  await expect(async () => {
    await texto.evaluate((elemento) => elemento.classList.remove('vw-text--hover'));
    await page.mouse.move(0, 0);
    await texto.hover();
    await expect(texto).toHaveClass(/vw-text--hover/, { timeout: 500 });
  }).toPass({ timeout: PRAZO_DO_AVATAR_MS });
}

export async function fecharVlibras(page: Page): Promise<void> {
  await page.locator('.vpw-header-btn-close').click();
  await expect(page.locator('[vw-access-button]')).toBeVisible();
}

/** O botão que o VLibras oferece no lugar do clique capturado. */
export function botaoInteragirDoVlibras(page: Page): Locator {
  return page.locator('.vw-links');
}

/** Fora de diálogo, acionar um botão só vale pelo «Interagir». */
export async function acionarPeloInteragir(page: Page, botao: Locator): Promise<void> {
  await botao.click();
  await botaoInteragirDoVlibras(page).click();
}

/** Clica em um texto e confere que o plugin pediu a tradução dele, e só dele. */
export async function conferirTraducaoDoTexto(page: Page, texto: Locator): Promise<void> {
  await page.evaluate(() => {
    const navegador = window as unknown as NavegadorComPlugin;
    navegador.textosEnviadosParaTraducao = [];
    navegador.plugin.translate = (enviado) => navegador.textosEnviadosParaTraducao.push(enviado);
  });
  const esperado = (await texto.innerText()).replace(/\s+/g, ' ').trim();
  await texto.click();
  const enviados = await page.evaluate(
    () => (window as unknown as NavegadorComPlugin).textosEnviadosParaTraducao,
  );
  expect(enviados.map((enviado) => enviado.trim())).toEqual([esperado]);
}
