import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { arquivoDeRetorno } from '../fixtures/arquivo-do-inep-sintetico';

/** O envio ao INEP e a importação do retorno feitos pela tela, contra a API real. */

/** Gera o envio da edição e devolve os CPFs da parte 1, lidos do arquivo baixado. */
export async function gerarEnvioEBaixarCpfs(
  page: Page,
  envio: Locator,
  importacao: Locator,
  edicao: string,
): Promise<string[]> {
  await esperarAEdicao([envio, importacao], edicao);
  await envio.getByLabel('Edição do ENEM').selectOption(edicao);
  await escolherLeiauteSeHouverOpcoes(envio, 'Leiaute do arquivo de envio');
  await envio.getByRole('button', { name: 'Gerar envio' }).click();
  await expect(envio.getByText('Envio gerado:')).toBeVisible();
  return baixarCpfs(page, envio, edicao);
}

async function esperarAEdicao(regioes: Locator[], edicao: string): Promise<void> {
  for (const regiao of regioes) {
    await expect(
      regiao.getByLabel('Edição do ENEM').locator(`option[value="${edicao}"]`),
    ).toHaveCount(1);
  }
}

async function baixarCpfs(page: Page, envio: Locator, edicao: string): Promise<string[]> {
  const download = page.waitForEvent('download');
  await envio.getByRole('button', { name: 'Baixar parte 1' }).click();
  const arquivo = await download;
  expect(arquivo.suggestedFilename()).toMatch(
    new RegExp(`-envio-${edicao}-parte-1-de-\\d+\\.txt$`),
  );
  const caminho = test.info().outputPath(`parte-1-${edicao}.txt`);
  await arquivo.saveAs(caminho);
  const cpfs = (await readFile(caminho, 'utf-8')).trim().split('\n');
  conferirCpfsDoEnvio(cpfs);
  return cpfs;
}

function conferirCpfsDoEnvio(cpfs: string[]): void {
  expect(cpfs.length).toBeGreaterThan(0);
  expect(cpfs.every((cpf) => /^\d{11}$/.test(cpf))).toBe(true);
  expect(new Set(cpfs).size).toBe(cpfs.length);
}

export async function importarArquivo(
  importacao: Locator,
  nome: string,
  linhas: string[],
): Promise<void> {
  await importacao.locator('input[type="file"]').setInputFiles({
    name: nome,
    mimeType: 'text/plain',
    buffer: arquivoDeRetorno(linhas),
  });
  await importacao.getByRole('button', { name: 'Importar notas' }).click();
}

/** Com um só leiaute ativo a tela já o escolhe e não mostra o campo; com mais, o teste escolhe. */
export async function escolherLeiauteSeHouverOpcoes(
  card: Locator,
  rotulo: string,
  opcao: string | { index: number } = { index: 1 },
): Promise<void> {
  const campo = card.getByLabel(rotulo);
  if ((await campo.count()) > 0) await campo.selectOption(opcao);
}
