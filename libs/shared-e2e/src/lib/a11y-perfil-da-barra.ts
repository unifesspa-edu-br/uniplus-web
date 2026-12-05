import { expect, type Locator, type Page } from '@playwright/test';
import { horizontalOverflow } from './a11y-reflow';
import { aplicarEspacamento, removerEspacamento } from './a11y-espacamento-de-texto';
import { instalarSondaCompleta } from './sonda-de-verificacoes';
import { NOME_DA_SONDA, type SondaDoNavegador } from './sonda-do-navegador';

/** Prazo para a gaveta terminar de animar antes de a geometria ser conferida. */
const PRAZO_DA_GEOMETRIA = 2_000;

/** Confere o perfil e o nome nas apresentações e ampliações da navegação. */
export async function assertPerfilDaBarraCompleto(
  page: Page,
  perfis: readonly string[],
): Promise<void> {
  const tamanhoOriginal = page.viewportSize();
  if (!tamanhoOriginal) throw new Error('A janela precisa ter tamanho definido');
  try {
    await executarCenarios(page, perfis);
  } finally {
    await removerEspacamento(page);
    await page.evaluate(() => (document.documentElement.style.zoom = ''));
    await page.evaluate(() => (document.documentElement.style.fontSize = ''));
    await page.setViewportSize(tamanhoOriginal);
  }
}

async function executarCenarios(page: Page, perfis: readonly string[]): Promise<void> {
  await instalarSondaCompleta(page);
  await verificarCenario(page, 1280, perfis);
  await verificarCenario(page, 320, perfis);
  await page.evaluate(() => (document.documentElement.style.zoom = '2'));
  await verificarCenario(page, 640, perfis);
  await page.evaluate(() => (document.documentElement.style.zoom = ''));
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  await verificarCenario(page, 1280, perfis);
  await verificarCenario(page, 320, perfis);
  await page.evaluate(() => (document.documentElement.style.fontSize = ''));
  await aplicarEspacamento(page);
  await verificarCenario(page, 320, perfis);
}

async function verificarCenario(
  page: Page,
  largura: number,
  perfis: readonly string[],
): Promise<void> {
  await page.setViewportSize({ width: largura, height: 900 });
  const botao = page.getByRole('button', { name: 'Abrir menu', exact: true });
  const gaveta = await botao.isVisible();
  if (gaveta) await botao.click();
  await verificarBarra(page, perfis[0]);
  if (gaveta) await page.keyboard.press('Escape');
  await verificarMenuDaConta(page, perfis);
}

async function verificarBarra(page: Page, perfil: string): Promise<void> {
  const grupo = page.getByTestId('sidebar-user-perfil');
  await expect(grupo).toBeVisible();
  await expect(grupo).toHaveAccessibleName(perfil);
  const texto = grupo.locator('.perfis__primeiro');
  await expect(texto).toHaveText(perfil);
  await verificarTextoInteiro(texto);
  await verificarTextoInteiro(
    grupo.locator('xpath=ancestor::*[contains(@class,"sidebar__user-info")]/strong'),
  );
  await verificarQuebra(texto);
  await verificarContraste(texto);
  expect(await horizontalOverflow(page)).toEqual([]);
}

async function verificarMenuDaConta(page: Page, perfis: readonly string[]): Promise<void> {
  await page.getByRole('button', { name: 'Abrir menu da conta' }).click();
  const grupo = page.getByTestId('auth-user-perfis');
  await expect(grupo).toHaveRole('group');
  await expect(grupo).toHaveAccessibleName('Perfis de acesso');
  const textos = grupo.locator('.menu__perfil');
  await expect(textos).toHaveText([...perfis]);
  for (let indice = 0; indice < perfis.length; indice++) {
    await verificarTextoInteiro(textos.nth(indice));
    await verificarContraste(textos.nth(indice));
  }
  await page.keyboard.press('Escape');
}

async function verificarTextoInteiro(texto: Locator): Promise<void> {
  await expect(texto).toBeVisible();
  await expect(async () => {
    expect(await texto.evaluate(textoDentroDaJanela)).toBe(true);
    expect((await texto.evaluate(medirAncestrais)).every(ancestralNaoCorta)).toBe(true);
    expect(await texto.evaluate(textoSemSobreposicao)).toBe(true);
  }).toPass({ timeout: PRAZO_DA_GEOMETRIA });
}

function textoDentroDaJanela(elemento: Element): boolean {
  const retangulo = elemento.getBoundingClientRect();
  return (
    retangulo.left >= -1 &&
    retangulo.top >= -1 &&
    retangulo.right <= innerWidth + 1 &&
    retangulo.bottom <= innerHeight + 1 &&
    elemento.scrollWidth <= elemento.clientWidth + 1 &&
    elemento.scrollHeight <= elemento.clientHeight + 1
  );
}

function medirAncestrais(elemento: Element) {
  const texto = elemento.getBoundingClientRect().toJSON();
  const medidas = [];
  for (let atual: Element | null = elemento; atual; atual = atual.parentElement) {
    const estilo = getComputedStyle(atual);
    const propriedades = ['overflow-x', 'overflow-y', 'text-overflow', 'visibility', 'opacity'];
    medidas.push({
      texto,
      limite: atual.getBoundingClientRect().toJSON(),
      estilos: propriedades.map((propriedade) => estilo.getPropertyValue(propriedade)),
    });
  }
  return medidas;
}

function ancestralNaoCorta(medida: ReturnType<typeof medirAncestrais>[number]): boolean {
  const { texto, limite, estilos } = medida;
  const [horizontal, vertical, reticencias, visibilidade, opacidade] = estilos;
  const cortadoNaHorizontal =
    horizontal !== 'visible' && (texto.left < limite.left - 1 || texto.right > limite.right + 1);
  const cortadoNaVertical =
    vertical !== 'visible' && (texto.top < limite.top - 1 || texto.bottom > limite.bottom + 1);
  return (
    !cortadoNaHorizontal &&
    !cortadoNaVertical &&
    reticencias !== 'ellipsis' &&
    visibilidade === 'visible' &&
    Number(opacidade) > 0
  );
}

function textoSemSobreposicao(elemento: Element): boolean {
  const selecao = document.createRange();
  selecao.selectNodeContents(elemento);
  for (const linha of Array.from(selecao.getClientRects())) {
    for (let x = linha.left + 0.5; x < linha.right; x += 2) {
      for (let y = linha.top + 0.5; y < linha.bottom; y += 2) {
        const alvo = document.elementFromPoint(x, y);
        if (!alvo || (!elemento.contains(alvo) && !alvo.contains(elemento))) return false;
      }
    }
  }
  return true;
}

async function verificarQuebra(texto: Locator): Promise<void> {
  await expect(async () => {
    expect(await texto.evaluate(perfilQuebraQuandoNecessario)).toBe(true);
  }).toPass({ timeout: PRAZO_DA_GEOMETRIA });
}

function perfilQuebraQuandoNecessario(elemento: Element): boolean {
  const intervalo = document.createRange();
  intervalo.selectNodeContents(elemento);
  const linhas = Array.from(intervalo.getClientRects());
  const copia = elemento.cloneNode(true) as HTMLElement;
  copia.removeAttribute('id');
  copia.style.cssText = 'position: fixed; left: -10000px; width: max-content; white-space: nowrap';
  elemento.parentElement?.appendChild(copia);
  const largura = copia.getBoundingClientRect().width;
  copia.remove();
  return largura <= elemento.getBoundingClientRect().width + 1 || linhas.length > 1;
}

async function verificarContraste(texto: Locator): Promise<void> {
  const contraste = await texto.evaluate((elemento, nome) => {
    const sonda = (window as unknown as Record<string, SondaDoNavegador>)[nome];
    const cor = sonda.parseColor(getComputedStyle(elemento).color);
    if (!cor) return 0;
    const fundo = sonda.effectiveBackground(elemento as HTMLElement);
    return sonda.contrastRatio(sonda.blend(cor, fundo), fundo);
  }, NOME_DA_SONDA);
  expect(contraste).toBeGreaterThanOrEqual(4.5);
}
