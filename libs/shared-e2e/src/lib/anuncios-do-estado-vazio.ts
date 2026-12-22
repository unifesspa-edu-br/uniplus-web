import type { Page } from '@playwright/test';

type JanelaComAnuncios = Window & { anunciosDoEstadoVazio?: string[] };

/**
 * Guarda cada texto que a região de aviso do estado vazio anuncia ao leitor de tela. O componente
 * apaga o texto segundos depois, e uma conferência feita na hora dependeria do instante em que roda.
 * Chamar antes de abrir a página.
 */
export async function registrarAnuncios(page: Page): Promise<() => Promise<readonly string[]>> {
  await page.addInitScript(observarAnuncios);
  return () => page.evaluate(() => (window as JanelaComAnuncios).anunciosDoEstadoVazio ?? []);
}

/** Roda no navegador: nada daqui pode vir de fora da própria função. */
function observarAnuncios(): void {
  const anuncios: string[] = [];
  let ultimo = '';
  (window as JanelaComAnuncios).anunciosDoEstadoVazio = anuncios;
  new MutationObserver(() => {
    const regiao = document.querySelector('ui-empty-state [role="status"]');
    const texto = regiao?.textContent?.trim() ?? '';
    if (texto && texto !== ultimo) anuncios.push(texto);
    ultimo = texto;
  }).observe(document, { childList: true, characterData: true, subtree: true });
}
