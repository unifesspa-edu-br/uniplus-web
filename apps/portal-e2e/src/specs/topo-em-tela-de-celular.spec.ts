import { expect, test, type Locator, type Page } from '@playwright/test';
import { abrirFormularioQueSalva } from '../support/convocacao-simulada';
import { abrirFormularioQueEnvia } from '../support/envio-da-convocacao-simulado';
import {
  irAUltimaSecao,
  prepararAparelho,
  respostaFinal,
} from '../support/formulario-da-convocacao-na-tela';
import { areaQueRola, botaoDoMenu, navegacaoPrincipal } from '../support/topo-do-portal';

const DURANTE_O_PRAZO = '2027-02-03T15:00:00Z';
const TELA = { width: 320, height: 640 };
/** Depois de «Resposta final» vêm Voltar, os dois botões de salvar o rascunho e Enviar. */
const ELEMENTOS_DEPOIS_DA_RESPOSTA = 4;

async function abrirNoCelular(page: Page): Promise<void> {
  await prepararAparelho(page, DURANTE_O_PRAZO, TELA.width);
  await page.setViewportSize(TELA);
  await abrirFormularioQueSalva(page);
}

async function bordas(elemento: Locator): Promise<{ topo: number; base: number }> {
  const caixa = await elemento.boundingBox();
  if (!caixa) throw new Error('Elemento sem caixa na tela');
  return { topo: caixa.y, base: caixa.y + caixa.height };
}

async function rolarAlemDe(page: Page, elemento: Locator): Promise<void> {
  const { base } = await bordas(elemento);
  await areaQueRola(page).evaluate((area, passo) => (area.scrollTop += passo), base);
}

/** A faixa da tela que sobra para o conteúdo: da barra da seção à faixa de baixo. */
async function areaLivre(page: Page): Promise<{ topo: number; base: number }> {
  const barraDaSecao = await bordas(page.locator('.step-bar'));
  const faixa = await bordas(page.locator('.portal-faixa-inferior'));
  return { topo: barraDaSecao.base, base: faixa.topo };
}

/** Confere o elemento em foco no conteúdo; devolve `false` quando não há um. */
async function conferirFocoADescoberto(page: Page): Promise<boolean> {
  const foco = page.locator('.portal-main :focus:not(.step-bar)');
  if ((await foco.count()) === 0) return false;
  const livre = await areaLivre(page);
  const caixa = await bordas(foco);
  const nome = await foco.evaluate((elemento) => elemento.outerHTML.slice(0, 120));
  expect(caixa.topo, `sob a barra da seção: ${nome}`).toBeGreaterThanOrEqual(livre.topo - 1);
  // O Firefox não rola o que já aparece em parte: basta o centro estar na área livre.
  const centro = (caixa.topo + caixa.base) / 2;
  expect(centro, `sob a faixa de baixo: ${nome}`).toBeLessThanOrEqual(livre.base + 1);
  return true;
}

async function percorrer(page: Page, tecla: 'Tab' | 'Shift+Tab'): Promise<number> {
  let conferidos = 0;
  for (let passo = 0; passo < ELEMENTOS_DEPOIS_DA_RESPOSTA; passo++) {
    await page.keyboard.press(tecla);
    if (await conferirFocoADescoberto(page)) conferidos++;
  }
  return conferidos;
}

test('depois de rolar, só a barra da seção fica fixa no topo', async ({ page }) => {
  await abrirNoCelular(page);
  await irAUltimaSecao(page);

  // Rola até pouco depois do começo da barra: no fim da página ela já saiu com o formulário.
  const { topo } = await bordas(page.locator('.step-bar'));
  await areaQueRola(page).evaluate((area, passo) => (area.scrollTop += passo), topo + 40);

  expect((await bordas(page.getByRole('banner'))).base).toBeLessThanOrEqual(0);
  expect(Math.abs((await bordas(page.locator('.step-bar'))).topo)).toBeLessThanOrEqual(1);
  const livre = await areaLivre(page);
  expect(livre.base - livre.topo).toBeGreaterThanOrEqual(TELA.height * 0.75);
});

test('o foco que percorre o fim do formulário não fica sob o que é fixo', async ({ page }) => {
  await abrirNoCelular(page);
  await irAUltimaSecao(page);
  await respostaFinal(page).focus();

  const paraFrente = await percorrer(page, 'Tab');
  // Com o foco já acima da tela, cada volta obriga o navegador a trazer o elemento para baixo da barra.
  await rolarAlemDe(page, page.getByRole('button', { name: 'Enviar formulário', exact: true }));
  const paraTras = await percorrer(page, 'Shift+Tab');

  // Sem isto o teste passaria sem conferir nada, com o foco fora do conteúdo.
  expect({ paraFrente, paraTras }).toEqual({
    paraFrente: ELEMENTOS_DEPOIS_DA_RESPOSTA,
    paraTras: ELEMENTOS_DEPOIS_DA_RESPOSTA,
  });
});

test('o campo com erro aparece abaixo da barra da seção', async ({ page }) => {
  await prepararAparelho(page, DURANTE_O_PRAZO, TELA.width);
  await page.setViewportSize(TELA);
  await abrirFormularioQueEnvia(page);
  await irAUltimaSecao(page);

  await page.getByRole('button', { name: 'Enviar formulário', exact: true }).click();

  await expect(respostaFinal(page)).toBeFocused();
  await conferirFocoADescoberto(page);
});

test('o menu abre pelo teclado e o Esc devolve o foco ao botão', async ({ page }) => {
  await abrirNoCelular(page);
  await expect(navegacaoPrincipal(page)).toHaveCount(0);

  await botaoDoMenu(page).press('Enter');
  await expect(navegacaoPrincipal(page).getByRole('link')).toHaveCount(4);
  await page.keyboard.press('Escape');

  await expect(navegacaoPrincipal(page)).toHaveCount(0);
  await expect(botaoDoMenu(page)).toBeFocused();
});
