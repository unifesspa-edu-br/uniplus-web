import { elementosCobertos } from '@uniplus/shared-e2e';
import { expect, test, type JSHandle, type Page } from '@playwright/test';
import { simularAcessoSemSessao } from '../support/servicos-simulados-sem-login';
import { areaQueRola } from '../support/topo-do-portal';

const JANELAS = [
  { width: 320, height: 720 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 900 },
];

async function conferirTexto(page: Page): Promise<void> {
  expect(
    await elementosCobertos(page, '.portal-scroll'),
    'Elementos cobertos pelos botões',
  ).toEqual([]);
}

async function conferirFocoCoberto(page: Page): Promise<void> {
  expect(
    await elementosCobertos(page, '.portal-scroll', true),
    'Foco coberto pelos botões',
  ).toEqual([]);
}

async function conferirSaidaComShiftTab(page: Page): Promise<void> {
  const anterior = await page.evaluateHandle(() => document.activeElement);
  await page.keyboard.press('Shift+Tab');
  expect(await anterior.evaluate((el) => document.activeElement !== el)).toBe(true);
  await conferirFocoCoberto(page);
}

async function avaliarFimDoPercurso(anterior: JSHandle<Element | null>): Promise<{
  permaneceu: boolean;
  terminou: boolean;
}> {
  return anterior.evaluate((el) => {
    const foco = document.activeElement;
    return {
      permaneceu: foco === el && foco !== document.body,
      terminou: foco === el || foco === document.body || !foco?.matches(':focus'),
    };
  });
}

async function avancarFoco(page: Page): Promise<boolean> {
  const anterior = await page.evaluateHandle(() => document.activeElement);
  await page.keyboard.press('Tab');
  const estado = await avaliarFimDoPercurso(anterior);
  if (estado.terminou) {
    const topoVisivel = await page.locator('.uni-back-to-top.is-visible').isVisible();
    const ultimo = topoVisivel ? 'button.uni-back-to-top' : 'button[vw-access-button]';
    expect(await anterior.evaluate((el, seletor) => el?.matches(seletor), ultimo)).toBe(true);
    if (estado.permaneceu) await conferirSaidaComShiftTab(page);
    return true;
  }
  await conferirFocoCoberto(page);
  return false;
}

async function conferirFoco(page: Page): Promise<void> {
  for (let indice = 0; indice < 40; indice++) {
    if (await avancarFoco(page)) return;
  }
  throw new Error('A navegação por Tab não chegou ao fim em 40 elementos');
}

async function conferirRolagem(page: Page): Promise<void> {
  const rolagem = areaQueRola(page);
  for (const percentual of [0, 25, 50, 75, 100]) {
    await rolagem.evaluate((el, valor) => {
      el.scrollTop = ((el.scrollHeight - el.clientHeight) * valor) / 100;
    }, percentual);
    await conferirTexto(page);
  }
}

async function conferirPagina(page: Page): Promise<void> {
  const vlibras = page.locator('[vw-access-button]');
  await expect(
    vlibras.locator('img').first(),
    'O widget VLibras local deve carregar',
  ).toBeVisible();
  await conferirTexto(page);
  await expect.poll(() => vlibras.evaluate((el: HTMLElement) => el.style.width)).toBe('200px');
  await expect(vlibras).toHaveCSS(
    'width',
    (page.viewportSize()?.width ?? 0) < 480 ? '44px' : '40px',
  );
  await conferirTexto(page);
  await conferirFoco(page);
  await conferirRolagem(page);
}

for (const janela of JANELAS) {
  test(`botões não cobrem o conteúdo em ${janela.width}px`, async ({ page }, info) => {
    await page.setViewportSize(janela);
    await simularAcessoSemSessao(page);
    await page.goto('/acessibilidade');
    await expect(page.getByRole('heading', { name: 'Acessibilidade', level: 1 })).toBeVisible();
    await conferirPagina(page);
    await page.screenshot({ path: info.outputPath(`${janela.width}-botoes.png`) });
  });
}
