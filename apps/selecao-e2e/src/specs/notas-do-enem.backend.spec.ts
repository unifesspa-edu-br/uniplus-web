import { readFile } from 'node:fs/promises';
import {
  entrarComoPersona,
  garantirConcessao,
  garantirPerfil,
  unidadeDoCertame,
} from '@uniplus/shared-e2e';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../fixtures/auth.fixture';
import {
  ERICK,
  FERNANDA,
  arquivoDeRetorno,
  linha,
  linhaDe23Campos,
} from '../fixtures/arquivo-do-inep-sintetico';
import { designarTitularNaBancaDeImportacao } from '../fixtures/designacao-da-banca-do-inep';
import { lotesDeNotasDoEnem, processoDasNotasDoEnem } from '../fixtures/processo-das-notas-do-enem';
import { escolherParteDeRetorno } from '../support/passos-da-tela-de-notas-do-enem';

/**
 * Envio ao INEP e importação das notas do ENEM contra a API real, sem simulação. Roda só com
 * `E2E_BACKEND_REAL=1` e a stack do `uniplus-api` no ar. O processo divulgado, com a etapa de nota
 * do ENEM, as edições declaradas e as inscrições enviadas das personas fictícias, é montado pela
 * própria spec (`processoDasNotasDoEnem`) e reaproveitado nas execuções seguintes.
 *
 * ```bash
 * E2E_BACKEND_REAL=1 npx playwright test -c apps/selecao-e2e/playwright.config.ts --project=selecao-backend-real
 * ```
 *
 * `E2E_EDICAO` indica a edição que as inscrições escolheram (padrão 2025).
 */
const EDICAO = process.env['E2E_EDICAO'] ?? '2025';
const APP = process.env['BASE_URL'] ?? 'http://localhost:4200';

/**
 * Quem opera o envio e a importação precisa de perfil na unidade do certame e de designação
 * como titular da banca de importação. Diogo é servidor e não está inscrito no processo.
 * O catálogo de leiautes do INEP é institucional e exige perfil de alcance próprio.
 */
const OPERADOR = 'diogo.souza';
/** O código e a versão do formato de retorno de 20 campos no catálogo da API. */
const RETORNO_DE_20_CAMPOS = 'INEP_ENEM_RETORNO|v1';
const PERFIS_DO_OPERADOR = [
  {
    nome: 'E2E notas do ENEM — operação do envio e da importação',
    permissoes: [
      'selecao:envios-inep:consultar',
      'selecao:lotes-notas-enem:consultar',
      'selecao:envios-inep:gerar',
      'selecao:notas-enem:importar',
    ],
  },
  {
    nome: 'E2E notas do ENEM — consulta dos leiautes do INEP',
    permissoes: ['selecao:leiautes-inep:consultar'],
  },
];

type LotesDaEdicao = Awaited<ReturnType<typeof lotesDeNotasDoEnem>>;

/** A importação mais recente do histórico; sem ela, o teste não tem o que conferir. */
function importacaoMaisRecente(lotes: LotesDaEdicao): LotesDaEdicao[number] {
  const maisRecente = lotes[0];
  if (maisRecente === undefined) throw new Error('A importação não apareceu no histórico.');
  return maisRecente;
}

function fraseDosCpfsAtualizados(total: number): string {
  return total === 1 ? '1 CPF atualizado.' : `${total} CPFs atualizados.`;
}

test.describe('Notas do ENEM contra a API real', () => {
  let processoId = '';

  test.beforeAll(async () => {
    test.setTimeout(1_800_000);
    for (const perfil of PERFIS_DO_OPERADOR) {
      const perfilId = await garantirPerfil(
        perfil.nome,
        'Acesso do operador à spec das notas do ENEM contra a API real.',
        perfil.permissoes,
      );
      await garantirConcessao(OPERADOR, perfilId, await unidadeDoCertame());
    }
    processoId = await processoDasNotasDoEnem();
    await designarTitularNaBancaDeImportacao(processoId, OPERADOR);
  });

  test('gera o envio, importa o retorno e recusa arquivos inválidos', async ({ browser }) => {
    const page = await entrarComoPersona(
      browser,
      APP,
      OPERADOR,
      `/processo-seletivo/${processoId}/notas-do-enem`,
    );
    await expect(page.getByRole('heading', { level: 1, name: 'Notas do ENEM' })).toBeVisible();
    const envio = page.getByRole('region', { name: 'Enviar CPFs ao INEP' });
    const importacao = page.getByRole('region', { name: 'Importar o retorno do INEP' });
    const cpfs = await gerarEnvioEBaixarCpfs(page, envio, importacao);
    const lotesAntes = await lotesDeNotasDoEnem(processoId, EDICAO);
    const linhas = cpfs.map((cpf, indice) =>
      linha(FERNANDA, indice + 1, cpf, lotesAntes.length + 1),
    );
    await importacao.getByLabel('Edição do ENEM').selectOption(EDICAO);
    await escolherParteDeRetorno(page, 1);
    await escolherLeiauteSeHouverOpcoes(
      importacao,
      'Leiaute do arquivo de retorno',
      RETORNO_DE_20_CAMPOS,
    );
    await importarArquivo(importacao, 'retorno-inep-sintetico.txt', linhas);
    const lotesDepois = await conferirImportacao(importacao, processoId, cpfs.length, lotesAntes);
    await recusarArquivoDe23Campos(importacao, cpfs);
    expect(await lotesDeNotasDoEnem(processoId, EDICAO)).toEqual(lotesDepois);
    await recusarArquivoDeOutraParte(importacao, cpfs, lotesAntes.length + 1);
    expect(await lotesDeNotasDoEnem(processoId, EDICAO)).toEqual(lotesDepois);
  });
});

async function gerarEnvioEBaixarCpfs(
  page: Page,
  envio: Locator,
  importacao: Locator,
): Promise<string[]> {
  for (const regiao of [envio, importacao]) {
    await expect(
      regiao.getByLabel('Edição do ENEM').locator(`option[value="${EDICAO}"]`),
    ).toHaveCount(1);
  }
  await envio.getByLabel('Edição do ENEM').selectOption(EDICAO);
  await escolherLeiauteSeHouverOpcoes(envio, 'Leiaute do arquivo de envio');
  await envio.getByRole('button', { name: 'Gerar envio' }).click();
  await expect(envio.getByText('Envio gerado:')).toBeVisible();
  return baixarCpfs(page, envio);
}

async function baixarCpfs(page: Page, envio: Locator): Promise<string[]> {
  const download = page.waitForEvent('download');
  await envio.getByRole('button', { name: 'Baixar parte 1' }).click();
  const arquivo = await download;
  expect(arquivo.suggestedFilename()).toMatch(
    new RegExp(`-envio-${EDICAO}-parte-1-de-\\d+\\.txt$`),
  );
  const caminho = test.info().outputPath('parte-1.txt');
  await arquivo.saveAs(caminho);
  const cpfs = (await readFile(caminho, 'utf-8')).trim().split('\n');
  conferirCpfsDoEnvio(cpfs);
  return cpfs;
}

function conferirCpfsDoEnvio(cpfs: string[]): void {
  expect(cpfs.length).toBeGreaterThan(0);
  expect(cpfs.every((cpf) => /^\d{11}$/.test(cpf))).toBe(true);
  expect(new Set(cpfs).size).toBe(cpfs.length);
  expect(cpfs).not.toContain(ERICK.cpf);
}

async function importarArquivo(importacao: Locator, nome: string, linhas: string[]): Promise<void> {
  await importacao.locator('input[type="file"]').setInputFiles({
    name: nome,
    mimeType: 'text/plain',
    buffer: arquivoDeRetorno(linhas),
  });
  await importacao.getByRole('button', { name: 'Importar notas' }).click();
}

async function conferirImportacao(
  importacao: Locator,
  processoId: string,
  total: number,
  anteriores: LotesDaEdicao,
): Promise<LotesDaEdicao> {
  await expect(importacao.getByRole('heading', { name: 'Resultado da importação' })).toBeVisible();
  const posteriores = await lotesDeNotasDoEnem(processoId, EDICAO);
  expect(posteriores).toHaveLength(anteriores.length + 1);
  const novo = importacaoMaisRecente(posteriores);
  expect(anteriores.map((item) => item.id)).not.toContain(novo.id);
  expect(anteriores.map((item) => item.arquivoHash)).not.toContain(novo.arquivoHash);
  expect(novo.totalDeLinhas).toBe(total);
  await conferirHistorico(importacao, posteriores.length, novo.totalDeInscritosAtualizados);
  await expect(
    importacao.getByRole('heading', { name: 'Nenhuma inscrição sem linha nesta edição' }),
  ).toBeVisible();
  return posteriores;
}

async function conferirHistorico(
  importacao: Locator,
  total: number,
  atualizados: number,
): Promise<void> {
  await expect(importacao.getByText(fraseDosCpfsAtualizados(atualizados))).toBeVisible();
  const historico = importacao.getByRole('region', { name: 'Importações de notas, com rolagem' });
  const linhas = historico.getByRole('row');
  await expect(linhas).toHaveCount(total + 1);
  await expect(linhas.nth(1).getByRole('cell').nth(1)).toHaveText(String(atualizados));
}

async function recusarArquivoDe23Campos(importacao: Locator, cpfs: string[]): Promise<void> {
  const linhas = cpfs.map((cpf, indice) => linhaDe23Campos(FERNANDA, indice + 1, cpf));
  await importarArquivo(importacao, 'retorno-inep-23-campos.txt', linhas);
  const alerta = importacao.getByRole('alert').filter({ hasText: 'Arquivo recusado' });
  await expect(alerta).toContainText('nenhuma nota foi gravada');
  await expect(alerta).toContainText('o arquivo tem 23 campos e o leiaute escolhido espera 20');
  await expect(alerta).toContainText('o arquivo exatamente como o INEP o devolveu');
}

async function recusarArquivoDeOutraParte(
  importacao: Locator,
  cpfs: string[],
  sequencia: number,
): Promise<void> {
  const substituidos = [...cpfs.slice(0, -1), ERICK.cpf];
  const linhas = substituidos.map((cpf, indice) => linha(FERNANDA, indice + 1, cpf, sequencia));
  await importarArquivo(importacao, 'retorno-inep-outra-parte.txt', linhas);
  const alerta = importacao.getByRole('alert').filter({ hasText: 'Arquivo recusado' });
  await expect(alerta).toContainText('nenhuma nota foi gravada');
  await expect(alerta).toContainText('O arquivo não corresponde à parte informada');
  const codigo = 'uniplus.selecao.notas_do_enem.retorno_nao_corresponde_a_parte';
  await expect(importacao.locator('code').filter({ hasText: codigo })).toBeVisible();
}

/** Com um só leiaute ativo a tela já o escolhe e não mostra o campo; com mais, o teste escolhe. */
async function escolherLeiauteSeHouverOpcoes(
  card: Locator,
  rotulo: string,
  opcao: string | { index: number } = { index: 1 },
): Promise<void> {
  const campo = card.getByLabel(rotulo);
  if ((await campo.count()) > 0) await campo.selectOption(opcao);
}
