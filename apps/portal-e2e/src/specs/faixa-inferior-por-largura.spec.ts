import { expect, test, type Locator, type Page } from '@playwright/test';
import { elementosCobertos, horizontalOverflow } from '@uniplus/shared-e2e';
import {
  conferirPreferenciaAplicada,
  instalarPreferencia,
} from '../support/preferencia-de-acessibilidade';
import { simularAcessoSemSessao } from '../support/servicos-simulados-sem-login';
import { areaQueRola } from '../support/topo-do-portal';

/** Espera o botão parar de se mover: o «voltar ao topo» aparece com uma transição de 8 px. */
async function caixaEstavel(controle: Locator) {
  let anterior = '';
  await expect
    .poll(async () => {
      const atual = JSON.stringify(await controle.boundingBox());
      const estavel = atual === anterior;
      anterior = atual;
      return estavel;
    })
    .toBe(true);
  return controle.boundingBox();
}

async function conferirControle(faixa: Locator, controle: Locator): Promise<void> {
  const area = await faixa.boundingBox();
  const caixa = await caixaEstavel(controle);
  expect(area).not.toBeNull();
  expect(caixa).not.toBeNull();
  if (!area || !caixa) throw new Error('Faixa ou controle sem caixa');
  expect(caixa.width).toBeGreaterThanOrEqual(44);
  expect(caixa.height).toBeGreaterThanOrEqual(44);
  expect(caixa.x).toBeGreaterThanOrEqual(area.x);
  expect(caixa.y).toBeGreaterThanOrEqual(area.y);
  expect(caixa.x + caixa.width).toBeLessThanOrEqual(area.x + area.width);
  expect(caixa.y + caixa.height).toBeLessThanOrEqual(area.y + area.height);
}

async function conferirBorda(faixa: Locator, contraste: boolean): Promise<void> {
  await expect(faixa).toHaveCSS('border-top-style', 'solid');
  await expect(faixa).not.toHaveCSS('border-top-width', '0px');
  if (contraste) {
    const cores = await faixa.evaluate((el) => {
      const estilo = getComputedStyle(el);
      return { borda: estilo.borderTopColor, fundo: estilo.backgroundColor };
    });
    expect(cores.borda).not.toBe(cores.fundo);
  }
}

async function conferirFaixa(page: Page, contraste: boolean): Promise<void> {
  const faixa = page.locator('.portal-faixa-inferior');
  await expect(faixa).toBeVisible();
  await expect(faixa).toHaveCSS('position', 'static');
  await conferirBorda(faixa, contraste);
  const fim = await page
    .locator('.portal-area-de-rolagem')
    .evaluate((el) => el.getBoundingClientRect().bottom);
  const inicio = await faixa.evaluate((el) => el.getBoundingClientRect().top);
  expect(Math.abs(fim - inicio)).toBeLessThanOrEqual(1);
}

async function conferirRolagem(page: Page, estreita: boolean): Promise<void> {
  const rolagem = areaQueRola(page);
  for (const percentual of [0, 50, 100]) {
    await rolagem.evaluate((el, valor) => {
      el.scrollTop = ((el.scrollHeight - el.clientHeight) * valor) / 100;
    }, percentual);
    expect(await elementosCobertos(page, '.portal-scroll'), `Rolagem ${percentual}%`).toEqual([]);
    const topo = page.locator('.uni-back-to-top.is-visible');
    if (estreita && (await topo.isVisible())) {
      await conferirControle(page.locator('.portal-faixa-inferior'), topo);
    }
  }
}

async function conferirLayout(page: Page, largura: number, contraste: boolean): Promise<void> {
  const faixa = page.locator('.portal-faixa-inferior');
  const vlibras = page.locator('[vw-access-button]');
  await expect(vlibras.locator('img').first()).toBeVisible();
  await expect.poll(() => vlibras.evaluate((el: HTMLElement) => el.style.width)).toBe('200px');
  if (largura < 480) {
    await conferirFaixa(page, contraste);
    await conferirControle(faixa, vlibras);
    await expect(page.locator('.portal-main')).not.toHaveCSS('padding-right', '80px');
  } else {
    await expect(faixa).toHaveCSS('display', 'contents');
    await expect(vlibras).toHaveCSS('position', 'absolute');
    await expect(page.locator('.portal-main')).toHaveCSS('padding-right', '80px');
  }
}

for (const largura of [320, 393, 479, 480, 768, 1279]) {
  for (const tema of ['light', 'contrast'] as const) {
    test(`faixa inferior em ${largura}px no tema ${tema}`, async ({ page }, info) => {
      test.skip(info.project.name !== 'chromium', 'Matriz executada no Chromium');
      await page.setViewportSize({ width: largura, height: 720 });
      await simularAcessoSemSessao(page);
      await instalarPreferencia(page, { tema, fonte: 'default' });
      await page.goto('/acessibilidade');
      await expect(page.getByRole('heading', { name: 'Acessibilidade', level: 1 })).toBeVisible();
      await conferirPreferenciaAplicada(page, { tema, fonte: 'default' });
      await conferirLayout(page, largura, tema === 'contrast');
      expect(await horizontalOverflow(page)).toEqual([]);
      await conferirRolagem(page, largura < 480);
    });
  }
}
