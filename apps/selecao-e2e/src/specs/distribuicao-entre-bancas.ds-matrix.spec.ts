import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  abrirADistribuicao,
  botaoDoModo,
  janelaDoModo,
  painelDoModo,
  servidorDoModo,
} from '../support/api-do-modo-de-distribuicao';
import { conferirAcessibilidadeDaTela } from '../support/passo-das-bancas';
import { medirTransbordoHorizontal } from '../support/rolagem-do-editor';
import { instalarPreferencia, temaDoProject } from '../support/tema';

test.describe('Modo de distribuição das pessoas entre as bancas — matriz DS @ds', () => {
  test('painel e confirmação cumprem axe, reflow e ordem de foco pelo teclado', async ({
    page,
  }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
    await abrirADistribuicao(page, servidorDoModo());
    await expect(painelDoModo(page)).toContainText('ainda não definida pela unidade');
    await conferirAcessibilidadeDaTela(page);

    await botaoDoModo(page).press('Enter');
    await expect(janelaDoModo(page).getByRole('button', { name: 'Fechar' })).toBeFocused();
    await passarPeloCorpoQueRola(page);
    await page.keyboard.press('Tab');
    await expect(janelaDoModo(page).getByRole('radio', { name: 'Automática' })).toBeFocused();
    await page.keyboard.press('Space');
    await page.keyboard.press('Tab');
    await expect(janelaDoModo(page).getByRole('button', { name: 'Cancelar' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(janelaDoModo(page).getByRole('button', { name: 'Confirmar' })).toBeFocused();
    await expect(janelaDoModo(page)).toContainText('são distribuídas em até 1 hora');
    await conferirAcessibilidadeDaTela(page);

    // Com o ponteiro, a pessoa clica no círculo desenhado ou no texto da opção.
    await opcaoDesenhada(page, 'Manual').locator('.radio__dot').click();
    await expect(janelaDoModo(page).getByRole('radio', { name: 'Manual' })).toBeChecked();
    await opcaoDesenhada(page, 'Automática').getByText('Automática').click();
    await expect(janelaDoModo(page).getByRole('radio', { name: 'Automática' })).toBeChecked();

    await page.keyboard.press('Escape');
    await expect(botaoDoModo(page)).toBeFocused();
  });
  test('com texto a 200% em 1280 e 768 px, o painel e a confirmação são utilizáveis pelo teclado', async ({
    page,
  }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
    for (const largura of [1280, 768]) {
      expect(await conferirModoComTextoAmpliado(page, largura)).toEqual({
        documento: 0,
        areaDeTrabalho: 0,
      });
    }
  });
});

async function conferirModoComTextoAmpliado(page: Page, largura: number) {
  const servidor = servidorDoModo();
  await page.setViewportSize({ width: largura, height: 720 });
  await abrirADistribuicao(page, servidor);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  await abrirModoPeloTeclado(page);
  await conferirOpcoesPeloTeclado(page);
  await page.keyboard.press('Enter');
  await expect(janelaDoModo(page)).toBeHidden();
  await expect.poll(() => servidor.definida).toBe(true);
  expect(servidor.modo).toBe('AUTOMATICA');
  return medirTransbordoHorizontal(page);
}

async function abrirModoPeloTeclado(page: Page): Promise<void> {
  for (let tentativa = 0; tentativa < 100; tentativa++) {
    await page.keyboard.press('Tab');
    if (await botaoDoModo(page).evaluate((botao) => botao === document.activeElement)) break;
  }
  await expect(botaoDoModo(page)).toBeFocused();
  await expect(botaoDoModo(page)).toBeInViewport({ ratio: 1 });
  expect(await medirTransbordoHorizontal(page)).toEqual({ documento: 0, areaDeTrabalho: 0 });
  await page.keyboard.press('Enter');
}

async function conferirOpcoesPeloTeclado(page: Page): Promise<void> {
  const janela = janelaDoModo(page);
  const fechar = janela.getByRole('button', { name: 'Fechar' });
  const automatica = janela.getByRole('radio', { name: 'Automática' });
  const manual = janela.getByRole('radio', { name: 'Manual' });
  const cancelar = janela.getByRole('button', { name: 'Cancelar' });
  const confirmar = janela.getByRole('button', { name: 'Confirmar' });
  await expect(fechar).toBeFocused();
  await expect(fechar).toBeInViewport({ ratio: 1 });
  expect(await medirTransbordoHorizontal(page)).toEqual({ documento: 0, areaDeTrabalho: 0 });
  await passarPeloCorpoQueRola(page);
  await page.keyboard.press('Tab');
  await expect(automatica).toBeFocused();
  await expect(automatica).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('ArrowDown');
  await expect(manual).toBeFocused();
  await expect(manual).toBeChecked();
  await expect(manual).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('ArrowUp');
  await expect(automatica).toBeFocused();
  await expect(automatica).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(cancelar).toBeFocused();
  await expect(cancelar).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Tab');
  await expect(confirmar).toBeFocused();
  await expect(confirmar).toBeInViewport({ ratio: 1 });
}

/** Quando o corpo da janela rola, ele é a primeira parada do teclado, antes das opções. */
async function passarPeloCorpoQueRola(page: Page): Promise<void> {
  const corpo = janelaDoModo(page).locator('.uni-dialog__body');
  if ((await corpo.getAttribute('tabindex')) === '0') await page.keyboard.press('Tab');
}

function opcaoDesenhada(page: Page, rotulo: string): Locator {
  return janelaDoModo(page).locator('label.radio').filter({ hasText: rotulo });
}
