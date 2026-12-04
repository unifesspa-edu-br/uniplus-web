import { expect, test, type Page } from '@playwright/test';
import { assertReflowContract, runAxeWcagAA } from '@uniplus/shared-e2e';
import { abrirInscricaoParaRefluxo, TITULOS_DAS_SECOES } from '../support/inscricao-para-refluxo';
import { capturarNavegacao } from '../support/captura-da-navegacao';
import { avancarParaProximaSecao } from '../support/navegacao-das-secoes';
import {
  conferirPreferenciaAplicada,
  instalarPreferencia,
  type TemaDaMatriz,
} from '../support/preferencia-de-acessibilidade';

const LARGURAS = [320, 390, 640, 1280, 1920];

async function elementosAlemDaJanela(page: Page): Promise<string[]> {
  return page.getByRole('main').evaluate((principal) =>
    Array.from(principal.querySelectorAll('*'))
      .filter((elemento) => elemento.getClientRects().length > 0)
      .filter((elemento) => elemento.getBoundingClientRect().right > window.innerWidth)
      .map((elemento) => `${elemento.tagName.toLowerCase()}.${elemento.classList.value}`),
  );
}

async function conferirNaLargura(page: Page, largura: number): Promise<void> {
  await page.setViewportSize({ width: largura, height: 720 });
  await assertReflowContract(page);
  expect(await elementosAlemDaJanela(page)).toEqual([]);
  const resultado = await runAxeWcagAA(page, { exclude: ['vlibras-widget, [vw]'] });
  expect(resultado.violations).toEqual([]);
}

async function conferirEstadoDoEnvio(page: Page, enviada: boolean): Promise<void> {
  const botao = page.getByRole('button', { name: 'Enviar inscrição' });
  if (enviada) await expect(botao).not.toHaveAttribute('aria-disabled', 'true');
  else await expect(botao).toHaveAttribute('aria-disabled', 'true');
}

async function percorrerSecoes(page: Page, tema: TemaDaMatriz, enviada: boolean): Promise<void> {
  for (const [indice, titulo] of TITULOS_DAS_SECOES.entries()) {
    await expect(page.getByRole('heading', { level: 3, name: titulo })).toBeVisible();
    for (const largura of LARGURAS) await conferirNaLargura(page, largura);
    await capturarNavegacao(page, indice + 1, tema, enviada);
    if (indice < TITULOS_DAS_SECOES.length - 1) await avancarParaProximaSecao(page);
  }
}

for (const tema of ['light', 'dark', 'contrast'] satisfies TemaDaMatriz[]) {
  for (const enviada of [false, true]) {
    const estado = enviada ? 'enviada' : 'incompleta';
    test(`seções cabem no tema ${tema}, com inscrição ${estado}`, async ({ page }) => {
      test.setTimeout(600_000);
      const preferencia = { tema, fonte: 'default' } as const;
      await instalarPreferencia(page, preferencia);
      await abrirInscricaoParaRefluxo(page, enviada);
      await conferirPreferenciaAplicada(page, preferencia);
      await expect(page.getByRole('button', { name: 'Enviar inscrição' })).toBeVisible();
      await conferirEstadoDoEnvio(page, enviada);
      await percorrerSecoes(page, tema, enviada);
    });
  }
}
