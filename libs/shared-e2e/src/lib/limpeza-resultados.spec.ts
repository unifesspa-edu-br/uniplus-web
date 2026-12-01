import { access, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FullConfig } from '@playwright/test';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ReporterMascaramento from './mascarar-resultados';

const arquivos = ['trace.zip', 'video.webm', 'captura.PNG'];
const cpfFicticioSemPontuacao = ['246', '813', '579', '02'].join('');

afterEach(() => vi.unstubAllEnvs());

async function preparar(diretorio: string): Promise<void> {
  for (const pasta of ['resultados', 'relatorio']) {
    const destino = join(diretorio, pasta, 'aninhado');
    await mkdir(destino, { recursive: true });
    for (const arquivo of [...arquivos, 'contexto.txt']) {
      await writeFile(join(destino, arquivo), cpfFicticioSemPontuacao);
    }
  }
}

async function executar(diretorio: string): Promise<void> {
  const reporter = new ReporterMascaramento();
  reporter.onBegin({
    rootDir: diretorio,
    projects: [{ outputDir: join(diretorio, 'resultados') }],
    reporter: [['json', { outputFolder: 'relatorio' }]],
  } as unknown as FullConfig);
  await reporter.onExit();
}

async function conferirBinario(caminho: string, preservado: boolean): Promise<void> {
  const existe = await access(caminho).then(
    () => true,
    () => false,
  );
  expect(existe).toBe(preservado);
  if (preservado) expect((await readFile(caminho, 'utf8')) === cpfFicticioSemPontuacao).toBe(true);
}

async function conferir(diretorio: string, preservados: boolean): Promise<void> {
  for (const pasta of ['resultados', 'relatorio']) {
    const destino = join(diretorio, pasta, 'aninhado');
    for (const arquivo of arquivos) await conferirBinario(join(destino, arquivo), preservados);
    const texto = await readFile(join(destino, 'contexto.txt'), 'utf8');
    expect(texto.includes(cpfFicticioSemPontuacao)).toBe(false);
    expect(texto.includes('***')).toBe(true);
  }
}

describe('limpeza dos resultados E2E', () => {
  for (const detalhado of [false, true]) {
    it(detalhado ? 'preserva binários ao depurar' : 'apaga binários por padrão', async () => {
      vi.stubEnv('E2E_REGISTRO_DETALHADO', detalhado ? '1' : undefined);
      const diretorio = await mkdtemp(join(tmpdir(), 'limpeza-e2e-'));
      try {
        await preparar(diretorio);
        await executar(diretorio);
        await conferir(diretorio, detalhado);
      } finally {
        await rm(diretorio, { recursive: true, force: true });
      }
    });
  }
});
