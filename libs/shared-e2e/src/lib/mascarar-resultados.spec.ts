import { access, mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FullConfig } from '@playwright/test';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ReporterMascaramento, { mascararDiretorio, mascararDocumentos } from './mascarar-resultados';

const cpf = ['246', '813', '579', '02'].join('');
const cpfPontuado = `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}`;
const rg = ['84', '765', '321', '0'].join('');
const rgPontuado = `${rg.slice(0, 2)}.${rg.slice(2, 5)}.${rg.slice(5, 8)}-${rg.slice(8)}`;
const retrato = `- textbox "CPF": ${cpfPontuado}\n- CPF: ${cpf}\n- textbox "RG": ${rgPontuado}\n- RG: ${rg}`;

function verificarMascaramento(conteudo: string): void {
  expect([cpf, cpfPontuado, rg, rgPontuado].some((cpfOuRg) => conteudo.includes(cpfOuRg))).toBe(
    false,
  );
  expect(conteudo.match(/\*\*\*\.813\.579-\*\*/g)?.length).toBe(2);
  expect(conteudo.match(/RG[^\n]*\*\*\*/g)?.length).toBe(2);
}

const textos = [
  'error-context.md',
  'anexo.txt',
  'anexo.json',
  'anexo.log',
  'anexo.csv',
  'anexo.xml',
  'anexo.yml',
  'anexo.yaml',
  'sem-extensao',
];

async function prepararAnexos(diretorio: string): Promise<void> {
  await mkdir(diretorio);
  for (const nome of textos) await writeFile(join(diretorio, nome), retrato);
  await writeFile(join(diretorio, 'imagem.bin'), retrato);
  await writeFile(
    join(diretorio, 'invalido'),
    Buffer.concat([Buffer.from([255]), Buffer.from(retrato)]),
  );
  await writeFile(
    join(diretorio, 'nulo.txt'),
    Buffer.concat([Buffer.from([0]), Buffer.from(retrato)]),
  );
}

async function verificarAnexos(diretorio: string): Promise<void> {
  const aninhado = join(diretorio, 'falha');
  await prepararAnexos(aninhado);
  await mascararDiretorio(diretorio);
  for (const nome of textos) verificarMascaramento(await readFile(join(aninhado, nome), 'utf8'));
  expect(await readFile(join(aninhado, 'imagem.bin'), 'utf8')).toBe(retrato);
  expect(await readFile(join(aninhado, 'invalido'))).toEqual(
    Buffer.concat([Buffer.from([255]), Buffer.from(retrato)]),
  );
  expect(await readFile(join(aninhado, 'nulo.txt'))).toEqual(
    Buffer.concat([Buffer.from([0]), Buffer.from(retrato)]),
  );
}

afterEach(() => vi.unstubAllEnvs());

describe('mascaramento de resultados E2E', () => {
  it('mascara documentos no retrato de falha', () => {
    verificarMascaramento(mascararDocumentos(retrato));
  });

  it('mascara RG com pontos e sem dígito final', () => {
    for (const rgTestado of ['12.345.678', '1.234.567']) {
      expect(mascararDocumentos(rgTestado)).toBe('***');
    }
  });

  it('preserva datas, horas, valores decimais e números sem agrupamento', () => {
    for (const textoPreservado of [
      '2026-12-01',
      '15:30:00',
      '1.234,56',
      '1.234.567,89',
      '1234567',
      '12345678',
    ]) {
      expect(mascararDocumentos(textoPreservado)).toBe(textoPreservado);
    }
  });

  it('mascara RG com dígito final seguido de vírgula e número', () => {
    expect(mascararDocumentos('12.345.678-9,123')).toBe('***,123');
    expect(mascararDocumentos('123456789,5')).toBe('***,5');
  });

  it('mascara RG seguido de pontuação', () => {
    for (const final of ['.', ',', ';', '\n']) {
      for (const rgTestado of [rg, rgPontuado]) {
        expect(mascararDocumentos(rgTestado + final)).toBe('***' + final);
      }
    }
  });

  it('percorre anexos textuais aninhados sem alterar outros arquivos', async () => {
    const diretorio = await mkdtemp(join(tmpdir(), 'resultados-e2e-'));
    try {
      await verificarAnexos(diretorio);
    } finally {
      await rm(diretorio, { recursive: true, force: true });
    }
  });
  it('mascara a saída de outro reporter e apaga o HTML por padrão', async () => {
    const diretorio = await mkdtemp(join(tmpdir(), 'reporters-e2e-'));
    try {
      await mkdir(join(diretorio, 'html'));
      await writeFile(join(diretorio, 'html', 'index.html'), retrato);
      await writeFile(join(diretorio, 'relatorio.json'), retrato);
      await executarReporter(diretorio);
      verificarMascaramento(await readFile(join(diretorio, 'relatorio.json'), 'utf8'));
      await expect(access(join(diretorio, 'html'))).rejects.toThrow();
    } finally {
      await rm(diretorio, { recursive: true, force: true });
    }
  });

  for (const chave of ['PLAYWRIGHT_HTML_OUTPUT_DIR', 'PLAYWRIGHT_HTML_REPORT']) {
    for (const detalhado of [false, true]) {
      it(`${chave}: ${detalhado ? 'preserva' : 'apaga'} o HTML`, async () => {
        await verificarHtmlDeAmbiente(chave, detalhado);
      });
    }
  }
});

async function executarReporter(diretorio: string): Promise<void> {
  const reporter = new ReporterMascaramento();
  reporter.onBegin({
    rootDir: diretorio,
    projects: [{ outputDir: diretorio }],
    reporter: [
      ['json', { outputFile: 'relatorio.json' }],
      ['html', { outputFolder: 'html' }],
    ],
  } as unknown as FullConfig);
  await reporter.onExit();
}

async function verificarHtmlDeAmbiente(chave: string, detalhado: boolean): Promise<void> {
  const diretorio = await mkdtemp(join(tmpdir(), 'html-e2e-'));
  configurarAmbiente(chave, diretorio, detalhado);
  try {
    await mkdir(join(diretorio, 'alternativo'));
    await mkdir(join(diretorio, 'html'));
    await writeFile(join(diretorio, 'alternativo', 'index.html'), retrato);
    await writeFile(join(diretorio, 'html', 'index.html'), retrato);
    await executarReporter(diretorio);
    await conferirHtml(diretorio, detalhado);
  } finally {
    await rm(diretorio, { recursive: true, force: true });
  }
}

async function conferirHtml(diretorio: string, detalhado: boolean): Promise<void> {
  for (const pasta of ['alternativo', 'html']) {
    const arquivo = join(diretorio, pasta, 'index.html');
    if (detalhado) expect(await readFile(arquivo, 'utf8')).toBe(retrato);
    else await expect(access(arquivo)).rejects.toThrow();
  }
}

function configurarAmbiente(chave: string, diretorio: string, detalhado: boolean): void {
  vi.stubEnv('PLAYWRIGHT_HTML_OUTPUT_DIR', undefined);
  vi.stubEnv('PLAYWRIGHT_HTML_REPORT', undefined);
  vi.stubEnv(chave, join(diretorio, 'alternativo'));
  vi.stubEnv('E2E_REGISTRO_DETALHADO', detalhado ? '1' : undefined);
}
