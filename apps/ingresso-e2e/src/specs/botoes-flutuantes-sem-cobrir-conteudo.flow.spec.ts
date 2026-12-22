import { expect, test } from '@playwright/test';
import {
  elementosCobertos,
  elementosNaAlturaDosBotoes,
  mockPermissoesEfetivas,
  registrarAnuncios,
} from '@uniplus/shared-e2e';
import { conferirPainelEmPreparacao } from '../fixtures/painel';

const LARGURAS = [320, 390, 768, 1280];

// O aplicativo só tem telas de preparação, curtas demais para rolar: a prova confere o botão do VLibras e o conteúdo.
for (const largura of LARGURAS) {
  test(`conteúdo administrativo sem cobertura em ${largura}px`, async ({ page }, info) => {
    await page.setViewportSize({ width: largura, height: 720 });
    await mockPermissoesEfetivas(page, ['selecao:processos:acompanhar']);
    const anuncios = await registrarAnuncios(page);
    await page.goto('/dashboard');
    await conferirPainelEmPreparacao(page, anuncios);
    await expect(page.locator('[vw-access-button]')).toBeVisible();
    await page.locator('main.page').evaluate((el) => el.scrollTo(0, el.scrollHeight));
    expect(await elementosNaAlturaDosBotoes(page, 'main.page')).not.toEqual([]);
    expect(await elementosCobertos(page, 'main.page')).toEqual([]);
    await page.screenshot({ path: info.outputPath(`${largura}-conteudo.png`) });
  });
}
