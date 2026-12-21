import { readFile } from 'node:fs/promises';
import {
  entrarComoPersona,
  garantirConcessao,
  garantirPerfil,
  unidadeDoCertame,
} from '@uniplus/shared-e2e';
import type { Locator } from '@playwright/test';
import { expect, test } from '../fixtures/auth.fixture';
import {
  ERICK,
  FERNANDA,
  arquivoDeRetorno,
  linha,
  linhaDe23Campos,
} from '../fixtures/arquivo-do-inep-sintetico';
import { designarTitularNaBancaDeImportacao } from '../fixtures/designacao-da-banca-do-inep';
import { cpfMascarado } from '../fixtures/notas-do-enem';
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

  test('gera o envio, baixa a parte, importa o retorno dela e recusa o arquivo fora do leiaute', async ({
    browser,
  }) => {
    const page = await entrarComoPersona(
      browser,
      APP,
      OPERADOR,
      `/processo-seletivo/${processoId}/notas-do-enem`,
    );
    await expect(page.getByRole('heading', { level: 1, name: 'Notas do ENEM' })).toBeVisible();
    const envio = page.getByRole('region', { name: 'Enviar CPFs ao INEP' });
    const importacao = page.getByRole('region', { name: 'Importar o retorno do INEP' });

    await expect(
      envio.getByLabel('Edição do ENEM').locator(`option[value="${EDICAO}"]`),
    ).toHaveCount(1);
    await expect(
      importacao.getByLabel('Edição do ENEM').locator(`option[value="${EDICAO}"]`),
    ).toHaveCount(1);

    // Envio: gerar só registra as partes; o arquivo de cada parte traz os CPFs das inscrições da
    // edição, um por linha, sem repetir. O retorno que segue é o da primeira parte.
    await envio.getByLabel('Edição do ENEM').selectOption(EDICAO);
    await escolherLeiauteSeHouverOpcoes(envio, 'Leiaute do arquivo de envio');
    await envio.getByRole('button', { name: 'Gerar envio' }).click();
    await expect(envio.getByText(/^Envio gerado:/)).toBeVisible();
    const download = page.waitForEvent('download');
    await envio.getByRole('button', { name: 'Baixar parte 1' }).click();
    const arquivo = await download;
    expect(arquivo.suggestedFilename()).toMatch(
      new RegExp(`-envio-${EDICAO}-parte-1-de-\\d+\\.txt$`),
    );
    const cpfs = (await readFile(await arquivo.path(), 'utf-8')).trim().split('\n');
    expect(cpfs.length).toBeGreaterThan(0);
    expect(cpfs.every((cpf) => /^\d{11}$/.test(cpf))).toBe(true);
    expect(new Set(cpfs).size).toBe(cpfs.length);
    // A linha sem inscrito precisa de alguém que não se inscreveu nesta edição.
    expect(cpfs).not.toContain(ERICK.cpf);

    // Retorno: todos os CPFs do envio presentes e uma pessoa não inscrita, que vira linha sem inscrito.
    // O número de inscrição no ENEM muda para produzir um arquivo inédito a cada importação.
    const lotesAntes = await lotesDeNotasDoEnem(processoId, EDICAO);
    const sequenciaDaImportacao = lotesAntes.length + 1;
    const presentes = cpfs.map((cpf, indice) =>
      linha(FERNANDA, indice + 1, cpf, sequenciaDaImportacao),
    );
    const linhaDoErick = presentes.length + 1;
    const linhas = [...presentes, linha(ERICK, linhaDoErick, ERICK.cpf, sequenciaDaImportacao)];
    await importacao.getByLabel('Edição do ENEM').selectOption(EDICAO);
    await escolherParteDeRetorno(page, 1);
    await escolherLeiauteSeHouverOpcoes(importacao, 'Leiaute do arquivo de retorno');
    await importacao.locator('input[type="file"]').setInputFiles({
      name: 'retorno-inep-sintetico.txt',
      mimeType: 'text/plain',
      buffer: arquivoDeRetorno(linhas),
    });
    await importacao.getByRole('button', { name: 'Importar notas' }).click();
    await expect(
      importacao.getByRole('heading', { name: 'Resultado da importação' }),
    ).toBeVisible();
    // A importação tem identificador e hash diferentes dos anteriores.
    const lotesDepois = await lotesDeNotasDoEnem(processoId, EDICAO);
    expect(lotesDepois).toHaveLength(lotesAntes.length + 1);
    const novo = importacaoMaisRecente(lotesDepois);
    expect(lotesAntes.map((lote) => lote.id)).not.toContain(novo.id);
    expect(lotesAntes.map((lote) => lote.arquivoHash)).not.toContain(novo.arquivoHash);
    expect(novo.totalDeLinhas).toBe(linhas.length);
    const totalAtualizado = novo.totalDeInscritosAtualizados;
    await expect(importacao.getByText(fraseDosCpfsAtualizados(totalAtualizado))).toBeVisible();
    const historico = importacao.getByRole('region', { name: 'Importações de notas, com rolagem' });
    const linhasDoHistorico = historico.getByRole('row');
    await expect(linhasDoHistorico).toHaveCount(lotesDepois.length + 1);
    await expect(linhasDoHistorico.nth(1).getByRole('cell').nth(1)).toHaveText(
      String(totalAtualizado),
    );
    await expect(importacao.getByText('Nenhuma inscrição sem linha nesta edição')).toBeVisible();
    await importacao
      .getByRole('button', { name: /^Ver ocorrências/ })
      .first()
      .click();
    await importacao.getByRole('tab', { name: /Linhas sem inscrito/ }).click();
    const linhaSemInscrito = importacao.getByRole('tabpanel').getByRole('row').nth(1);
    await expect(linhaSemInscrito).toContainText(String(linhaDoErick));
    await expect(linhaSemInscrito).toContainText(ERICK.nome);
    await expect(linhaSemInscrito).toContainText('Masculino');
    await expect(linhaSemInscrito).toContainText(cpfMascarado(ERICK.cpf));
    await expect(importacao.getByText(ERICK.cpf)).toHaveCount(0);

    // Arquivo de 23 campos com o leiaute de 20: recusado inteiro, nada gravado.
    await importacao.locator('input[type="file"]').setInputFiles({
      name: 'retorno-inep-23-campos.txt',
      mimeType: 'text/plain',
      buffer: arquivoDeRetorno(
        cpfs.map((cpf, indice) => linhaDe23Campos(FERNANDA, indice + 1, cpf)),
      ),
    });
    await importacao.getByRole('button', { name: 'Importar notas' }).click();
    const alerta = importacao.getByRole('alert').filter({ hasText: 'Arquivo recusado' });
    await expect(alerta).toContainText('nenhuma nota foi gravada');
    await expect(alerta).toContainText('Envie o arquivo exatamente como o INEP o devolveu');
    expect(await lotesDeNotasDoEnem(processoId, EDICAO)).toEqual(lotesDepois);
  });
});

/** Com um só leiaute ativo a tela já o escolhe e o mostra como texto; com mais, escolhe o primeiro. */
async function escolherLeiauteSeHouverOpcoes(card: Locator, rotulo: string): Promise<void> {
  const campo = card.getByLabel(rotulo);
  if ((await campo.count()) > 0) await campo.selectOption({ index: 1 });
}
