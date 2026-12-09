import { expect, type Page, type TestInfo } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { PROCESSO_ID } from '../fixtures/processo-da-revisao';
import { mockarProcesso } from './api-da-revisao';
import { EnvioDeAnexosMockado } from './envio-de-anexos';
import { identificadoresDe, medirTransbordo } from './medicoes-do-passo';

export async function semViolacaoNemTransbordo(page: Page): Promise<void> {
  expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  const medida = await medirTransbordo(page);
  expect(medida.documento).toBeLessThanOrEqual(1);
  expect(medida.scroller).toBeLessThanOrEqual(1);
}

export async function abrirRevisaoPeloTeclado(page: Page): Promise<void> {
  if ((page.viewportSize()?.width ?? 0) < 768) {
    await page.getByRole('button', { name: 'Abrir lista de etapas' }).focus();
    await page.keyboard.press('Enter');
  }
  const etapas = page.getByRole((page.viewportSize()?.width ?? 0) < 768 ? 'dialog' : 'navigation', {
    name: 'Etapas do cadastro',
  });
  await etapas.getByRole('button', { name: 'Revisão e publicação' }).focus();
  await page.keyboard.press('Enter');
}

export async function prepararAnexos(page: Page): Promise<EnvioDeAnexosMockado> {
  const envios = new EnvioDeAnexosMockado();
  await mockarProcesso(page);
  await envios.instalar(page);
  await page.goto(`/processo-seletivo/${PROCESSO_ID}`);
  await abrirRevisaoPeloTeclado(page);
  await expect(page.locator('#anexos-edital-arquivo')).toBeEnabled();
  await page.locator('#anexos-edital-arquivo').setInputFiles([
    { name: 'cronograma.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') },
    { name: 'formulario.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') },
  ]);
  await expect(page.getByRole('button', { name: 'Descer o anexo cronograma.pdf' })).toBeEnabled();
  await expect.poll(() => envios.lista.length).toBe(2);
  return envios;
}

export async function conferirOrdem(page: Page, nomes: readonly string[]): Promise<void> {
  const itens = page.getByRole('list', { name: 'Nomes dos anexos' }).locator(':scope > li');
  await expect(itens).toHaveCount(2);
  for (const [indice, nome] of nomes.entries()) {
    await expect(itens.nth(indice).getByLabel(`Nome do anexo ${nome}`)).toHaveValue(nome);
    await expect(itens.nth(indice)).toContainText(`Anexo ${indice + 1} de 2`);
  }
}

export async function trocarPeloTeclado(page: Page, envios: EnvioDeAnexosMockado): Promise<void> {
  const ids = envios.lista.map((anexo) => anexo.documentoId);
  const botao = page.getByRole('button', { name: 'Descer o anexo cronograma.pdf' });
  const gravacao = aguardarGravacao(page);
  await focarBotaoDeDescer(page);
  await page.keyboard.press('Enter');
  const corpo = (await gravacao).postDataJSON() as { anexos: { documentoId: string }[] };
  expect(corpo.anexos.map((anexo) => anexo.documentoId)).toEqual([ids[1], ids[0]]);
  await conferirOrdem(page, ['formulario.pdf', 'cronograma.pdf']);
  await expect(botao).toBeFocused();
  await expect(
    page.locator('[aria-live]').filter({ hasText: 'cronograma.pdf agora é o anexo 2 de 2.' }),
  ).toHaveCount(1);
}

async function focarBotaoDeDescer(page: Page): Promise<void> {
  const botao = page.getByRole('button', { name: 'Descer o anexo cronograma.pdf' });
  await page.getByLabel('Nome do anexo cronograma.pdf').focus();
  for (
    let tentativa = 0;
    tentativa < 8 && !(await botao.evaluate((el) => el === document.activeElement));
    tentativa++
  ) {
    await page.keyboard.press('Tab');
  }
  await expect(botao, 'O botão de descer não recebeu foco após oito Tabs').toBeFocused();
}

function aguardarGravacao(page: Page) {
  return page.waitForRequest(
    (pedido) =>
      pedido.method() === 'PUT' &&
      pedido.url().endsWith(`/processos-seletivos/${PROCESSO_ID}/edital/anexos`),
  );
}

export async function registrarEstado(page: Page, info: TestInfo, nome: string): Promise<void> {
  await page.screenshot({ fullPage: true, path: info.outputPath(`${nome}.png`) });
}
