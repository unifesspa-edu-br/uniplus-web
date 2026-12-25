import { expect, test, type Locator, type Page } from '@playwright/test';
import { assertReflowContract, runAxeWcagAA } from '@uniplus/shared-e2e';
import { capturarBotoes } from '../support/captura-das-etapas';
import { elementosAlemDaJanela } from '../support/elementos-alem-da-janela';
import {
  abrirEtapasParaRefluxo,
  ROTULO_DA_PENDENCIA,
} from '../support/inscricao-com-etapas-para-refluxo';
import { avancarParaProximaSecao } from '../support/navegacao-das-secoes';
import {
  conferirPreferenciaAplicada,
  instalarPreferencia,
  type TemaDaMatriz,
} from '../support/preferencia-de-acessibilidade';
import { conferirTextoDoBotao } from '../support/texto-do-botao-sem-corte';

const LARGURAS = [320, 390, 640, 1280, 1920];

async function conferir(page: Page, botoes: Locator): Promise<void> {
  await assertReflowContract(page);
  expect(await elementosAlemDaJanela(page)).toEqual([]);
  expect((await runAxeWcagAA(page, { exclude: ['vlibras-widget, [vw]'] })).violations).toEqual([]);
  for (const botao of await botoes.all()) {
    await expect(botao).toBeVisible();
    expect((await botao.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
}

async function conferirOcorrencia(page: Page, tema: TemaDaMatriz): Promise<void> {
  const acrescentar = page.getByRole('button', { name: /^Acrescentar/ });
  await acrescentar.click();
  const remover = page.getByRole('button', { name: /^Remover Integrante 1/ });
  // O título da ocorrência é gerado pela aplicação, não pelo rótulo do grupo.
  await expect(remover).toBeVisible();
  expect((await remover.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await conferir(page, acrescentar);
  await capturarBotoes(page, acrescentar.or(remover), 'grupo-com-ocorrencia', tema);
  await remover.click();
}

async function conferirGrupo(page: Page, tema: TemaDaMatriz, largura: number): Promise<void> {
  await page.setViewportSize({ width: largura, height: 720 });
  const acrescentar = page.getByRole('button', { name: /^Acrescentar/ });
  const declarar = page.getByRole('button', { name: /^Declarar que não há / });
  await expect(acrescentar).toBeVisible();
  await expect(declarar).toBeVisible();
  await conferir(page, acrescentar.or(declarar));
  await conferirTextoDoBotao(acrescentar, false);
  await conferirTextoDoBotao(declarar, largura === 320);
  await capturarBotoes(page, acrescentar.or(declarar), 'grupo', tema);
  await conferirOcorrencia(page, tema);
}

async function conferirDocumentos(page: Page, tema: TemaDaMatriz, largura: number): Promise<void> {
  await page.setViewportSize({ width: largura, height: 720 });
  const pendencia = page.getByRole('button', { name: ROTULO_DA_PENDENCIA });
  await expect(pendencia).toBeVisible();
  await conferir(page, pendencia);
  await conferirTextoDoBotao(pendencia, largura === 320);
  await capturarBotoes(page, pendencia, 'documentos', tema);
}

for (const tema of ['light', 'dark', 'contrast'] satisfies TemaDaMatriz[]) {
  test(`etapas cabem no tema ${tema}`, async ({ page }) => {
    test.setTimeout(600_000);
    const preferencia = { tema, fonte: 'default' } as const;
    await instalarPreferencia(page, preferencia);
    await abrirEtapasParaRefluxo(page);
    await conferirPreferenciaAplicada(page, preferencia);
    await expect(
      page.getByRole('heading', { name: 'Composição familiar', level: 3 }),
    ).toBeVisible();
    for (const largura of LARGURAS) await conferirGrupo(page, tema, largura);
    await avancarParaProximaSecao(page);
    for (const largura of LARGURAS) await conferirDocumentos(page, tema, largura);
  });
}
