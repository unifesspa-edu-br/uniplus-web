import { expect, test, type Page, type TestInfo } from '@playwright/test';
import {
  abrirComServidor,
  gravarVagas,
  reabrirVagas,
  type ServidorDasOpcoes,
} from '../support/lista-de-espera-das-vagas';

const ROTULO = 'O edital pede o curso da lista de espera';

async function ligar(page: Page, servidor: ServidorDasOpcoes): Promise<void> {
  await expect(page.getByLabel(ROTULO)).not.toBeChecked();
  await page.getByLabel('Número de opções de curso').selectOption('2');
  await page.getByLabel(ROTULO).check();
  await gravarVagas(page);
  await expect
    .poll(() => servidor.envios.at(-1))
    .toEqual({ numero: 2, indicaCursoDaListaDeEspera: true });
}

async function reduzir(page: Page, servidor: ServidorDasOpcoes, info: TestInfo): Promise<void> {
  await reabrirVagas(page, info);
  await expect(page.getByLabel(ROTULO)).toBeChecked();
  await page.getByLabel('Número de opções de curso').selectOption('1');
  await gravarVagas(page);
  await expect
    .poll(() => servidor.envios.at(-1))
    .toEqual({ numero: 1, indicaCursoDaListaDeEspera: true });
}

async function desligar(page: Page, servidor: ServidorDasOpcoes, info: TestInfo): Promise<void> {
  await reabrirVagas(page, info);
  await page.getByLabel(ROTULO).uncheck();
  await gravarVagas(page);
  await expect
    .poll(() => servidor.envios.at(-1))
    .toEqual({ numero: 1, indicaCursoDaListaDeEspera: false });
}

test('grava, reabre e preserva o pedido ao mudar somente o número', async ({ page }, info) => {
  const servidor = await abrirComServidor(page, info);
  await ligar(page, servidor);
  await reduzir(page, servidor, info);
  await desligar(page, servidor, info);
});

test('mostra Sim e Não em consulta sem caixa editável', async ({ page }, info) => {
  const servidor = await abrirComServidor(page, info);
  servidor.publicado = true;
  for (const indica of [true, false]) {
    servidor.opcoes = { numero: 1, indicaCursoDaListaDeEspera: indica };
    await reabrirVagas(page, info);
    const secao = page.locator('sel-opcoes-de-curso');
    await expect(secao).toContainText('Pede o curso da lista de espera');
    await expect(secao).toContainText(indica ? 'Sim' : 'Não');
    await expect(page.getByLabel(ROTULO)).toHaveCount(0);
  }
});
