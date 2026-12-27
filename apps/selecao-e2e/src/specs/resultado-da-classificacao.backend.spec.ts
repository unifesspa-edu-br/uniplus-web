import { execFile, execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { expect, type Browser, type Page, type TestInfo } from '@playwright/test';
import { entrarComoPersona } from '@uniplus/shared-e2e';
import { test } from '../fixtures/auth.fixture';
import {
  calcularResultado,
  OPERADOR_DO_RESULTADO,
  prepararResultado,
} from '../fixtures/resultado-da-classificacao-real';

const APLICACAO = process.env['BASE_URL'] ?? 'http://localhost:4200';
const CONVERSOR = process.env['E2E_CONTEINER_DO_CONVERSOR'];
const PRAZO_DA_GERACAO_MS = 180_000;
const PRAZO_DO_CONVERSOR_MS = 60_000;
const PRAZO_DA_CONSULTA_DO_CONVERSOR_MS = 3_000;
const executar = promisify(execFile);
type Cenario = Awaited<ReturnType<typeof prepararResultado>>;
type ArquivoGerado = { nome: string; tamanhoEmBytes: number };

function mensagemDoCalculoAusente(dados: {
  impedimentosDaPrimeiraPublicacao: { codigo: string; mensagem: string }[];
}): string {
  const impedimento = dados.impedimentosDaPrimeiraPublicacao.find(
    (item) => item.codigo === 'uniplus.selecao.classificacao.calculo_ausente',
  );
  if (!impedimento) throw new Error('A API não informou a ausência de cálculo.');
  return impedimento.mensagem;
}

async function abrirResultado(browser: Browser, cenario: Cenario): Promise<Page> {
  const rota = `/processo-seletivo/${cenario.processoId}/publicacoes/${cenario.produtoId}/resultado`;
  return entrarComoPersona(browser, APLICACAO, OPERADOR_DO_RESULTADO, rota);
}

async function conferirPdf(page: Page, esperado: ArquivoGerado): Promise<void> {
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: `Baixar ${esperado.nome}`, exact: true }).click();
  const arquivo = await download;
  expect(arquivo.suggestedFilename()).toBe(esperado.nome);
  const caminho = await arquivo.path();
  expect(caminho).not.toBeNull();
  if (caminho === null) throw new Error('O arquivo não foi baixado.');
  const conteudo = await readFile(caminho);
  expect(conteudo.length).toBe(esperado.tamanhoEmBytes);
  expect(conteudo.subarray(0, 5).toString()).toBe('%PDF-');
  expect(conteudo.toString('latin1').trimEnd().endsWith('%%EOF')).toBe(true);
}

function arquivoPdf(dados: { arquivos: ArquivoGerado[] }): ArquivoGerado {
  const pdf = dados.arquivos.find((arquivo) => arquivo.nome.toLowerCase().endsWith('.pdf'));
  if (!pdf) throw new Error('A API não informou um arquivo PDF gerado.');
  expect(pdf.tamanhoEmBytes).toBeGreaterThan(0);
  return pdf;
}

async function conferirFalhaDoConversor(page: Page, conversor: string): Promise<void> {
  try {
    execFileSync('docker', ['stop', conversor], { stdio: 'ignore' });
    await page.getByRole('button', { name: 'Gerar documento' }).click();
    await expect(page.getByText('Documento: Não foi possível gerar.')).toBeVisible({
      timeout: PRAZO_DA_GERACAO_MS,
    });
    await expect(
      page.getByText(
        /Um serviço necessário para gerar ou guardar o arquivo está indisponível|A geração passou do prazo máximo/,
      ),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Gerar de novo' })).toBeVisible();
  } finally {
    execFileSync('docker', ['start', conversor], { stdio: 'ignore' });
    await expect
      .poll(
        async () => {
          try {
            await executar(
              'docker',
              ['exec', conversor, 'curl', '-sf', 'http://localhost:3000/health'],
              {
                timeout: PRAZO_DA_CONSULTA_DO_CONVERSOR_MS,
              },
            );
            return true;
          } catch {
            return false;
          }
        },
        {
          timeout: PRAZO_DO_CONVERSOR_MS,
          message: 'O conversor não ficou disponível em 60 segundos.',
        },
      )
      .toBe(true);
  }
}

async function iniciarGeracao(page: Page, info: TestInfo): Promise<ArquivoGerado> {
  let botao = 'Gerar documento';
  if (CONVERSOR) {
    await conferirFalhaDoConversor(page, CONVERSOR);
    botao = 'Gerar de novo';
  } else {
    info.annotations.push({
      type: 'observação',
      description: 'A falha do conversor não foi comprovada.',
    });
  }
  const leitura = page.waitForResponse(
    async (resposta) => {
      if (resposta.request().method() !== 'GET' || !resposta.ok()) return false;
      if (!/\/documentos-do-resultado\/[^/]+$/.test(new URL(resposta.url()).pathname)) return false;
      const dados = (await resposta.json()) as { situacao: { codigo: string } };
      return dados.situacao.codigo === 'PRONTO';
    },
    { timeout: PRAZO_DA_GERACAO_MS },
  );
  await page.getByRole('button', { name: botao }).click();
  const dados = (await (await leitura).json()) as { arquivos: ArquivoGerado[] };
  return arquivoPdf(dados);
}

test.describe('Documento do resultado contra a API real', () => {
  test.describe.configure({ mode: 'serial' });
  let cenario: Cenario;

  test.beforeAll(async () => {
    test.setTimeout(1_800_000);
    cenario = await prepararResultado();
  });

  test('mostra o impedimento devolvido quando a classificação não foi calculada', async ({
    browser,
  }) => {
    const page = await abrirResultado(browser, cenario);
    const leitura = page.waitForResponse((r) => r.url().includes('/impedimentos-da-publicacao'));
    await page.reload();
    const resposta = await leitura;
    const dados = (await resposta.json()) as {
      impedimentosDaPrimeiraPublicacao: { codigo: string; mensagem: string }[];
    };
    await expect(page.getByText(mensagemDoCalculoAusente(dados), { exact: true })).toBeVisible();
    await page.context().close();
  });

  test('gera e baixa o PDF no computador e no celular', async ({ browser }, info) => {
    test.setTimeout(600_000);
    await calcularResultado(browser, cenario.processoId);
    const page = await abrirResultado(browser, cenario);
    try {
      const pdf = await iniciarGeracao(page, info);
      await expect(page.getByText('Documento: Pronto.')).toBeVisible({
        timeout: PRAZO_DA_GERACAO_MS,
      });
      await conferirPdf(page, pdf);
      await page.setViewportSize({ width: 320, height: 640 });
      await conferirPdf(page, pdf);
    } finally {
      await page.context().close();
    }
  });
});
