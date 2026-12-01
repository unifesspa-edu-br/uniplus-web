import { readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import type { FullConfig } from '@playwright/test';
import type { Reporter } from '@playwright/test/reporter';

const EXTENSOES_TEXTO = new Set(['.md', '.txt', '.json', '.log', '.csv', '.xml', '.yml', '.yaml']);

const EXTENSOES_DESCARTAVEIS = new Set([
  '.zip',
  '.webm',
  '.mp4',
  '.mov',
  '.avi',
  '.mkv',
  '.m4v',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.bmp',
  '.tif',
  '.tiff',
]);

const CPF = /(?<!\d)(\d{3})\.?(\d{3})\.?(\d{3})-?(\d{2})(?!\d)/g;
const RG = /(?<![\d.])(?:\d{1,2}\.\d{3}\.\d{3}(?:-[\dXx]|(?![.,]\d))|\d{8}[\dXx])(?!\d|-[\dXx])/g;

export function mascararDocumentos(texto: string): string {
  return texto.replace(CPF, '***.$2.$3-**').replace(RG, '***');
}

async function mascararArquivo(caminho: string): Promise<void> {
  const extensao = extname(caminho).toLowerCase();
  if (extensao && !EXTENSOES_TEXTO.has(extensao)) return;
  const bytesDoArquivo = await readFile(caminho);
  if (bytesDoArquivo.includes(0)) return;
  let original: string;
  try {
    original = new TextDecoder('utf-8', { fatal: true }).decode(bytesDoArquivo);
  } catch {
    return;
  }
  const mascarado = mascararDocumentos(original);
  if (original !== mascarado) await writeFile(caminho, mascarado, 'utf8');
}

async function listarEntradas(diretorio: string) {
  try {
    return await readdir(diretorio, { withFileTypes: true });
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw erro;
  }
}

export async function mascararDiretorio(
  diretorio: string,
  apagar = false,
  excluidos = new Set<string>(),
): Promise<void> {
  for (const entrada of await listarEntradas(diretorio)) {
    const caminho = join(diretorio, entrada.name);
    if (excluidos.has(resolve(caminho))) continue;
    if (entrada.isDirectory()) await mascararDiretorio(caminho, apagar, excluidos);
    else if (entrada.isFile()) await tratarArquivo(caminho, apagar);
  }
}

async function tratarArquivo(caminho: string, apagar: boolean): Promise<void> {
  if (apagar && EXTENSOES_DESCARTAVEIS.has(extname(caminho).toLowerCase())) {
    await rm(caminho);
  } else {
    await mascararArquivo(caminho);
  }
}

async function mascararCaminho(
  caminho: string,
  apagar: boolean,
  excluidos: Set<string>,
): Promise<void> {
  if (excluidos.has(resolve(caminho))) return;
  try {
    const informacoesDoCaminho = await stat(caminho);
    if (informacoesDoCaminho.isDirectory()) await mascararDiretorio(caminho, apagar, excluidos);
    else if (informacoesDoCaminho.isFile()) await tratarArquivo(caminho, apagar);
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code !== 'ENOENT') throw erro;
  }
}

function caminhosDeRelatorios(configuracao: FullConfig): string[] {
  const base = configuracao.configFile ? dirname(configuracao.configFile) : configuracao.rootDir;
  const caminhos: string[] = [];
  for (const [nome, opcoes] of configuracao.reporter) {
    if (nome === 'html') continue;
    for (const chave of ['outputFile', 'outputFolder', 'outputDir']) {
      const opcaoInformada: unknown = opcoes?.[chave];
      if (typeof opcaoInformada === 'string') caminhos.push(resolve(base, opcaoInformada));
    }
  }
  return caminhos;
}

function caminhosHtml(configuracao: FullConfig): Set<string> {
  const base = configuracao.configFile ? dirname(configuracao.configFile) : configuracao.rootDir;
  const caminhos = new Set<string>();
  for (const [nome, opcoes] of configuracao.reporter) {
    if (nome !== 'html') continue;
    const pasta: unknown = opcoes?.['outputFolder'];
    caminhos.add(resolve(base, typeof pasta === 'string' ? pasta : 'playwright-report'));
  }
  for (const chave of ['PLAYWRIGHT_HTML_OUTPUT_DIR', 'PLAYWRIGHT_HTML_REPORT']) {
    const textoDaVariavel = process.env[chave];
    if (textoDaVariavel) caminhos.add(resolve(textoDaVariavel));
  }
  return caminhos;
}

async function mascararResultados(configuracao: FullConfig): Promise<void> {
  const caminhos = new Set(configuracao.projects.map((projeto) => projeto.outputDir));
  for (const caminho of caminhosDeRelatorios(configuracao)) caminhos.add(caminho);
  const apagar = process.env['E2E_REGISTRO_DETALHADO'] !== '1';
  const html = caminhosHtml(configuracao);
  if (apagar) for (const caminho of html) await rm(caminho, { recursive: true, force: true });
  for (const caminho of caminhos) await mascararCaminho(caminho, apagar, html);
}

export default class ReporterMascaramento implements Reporter {
  private configuracao!: FullConfig;

  onBegin(configuracao: FullConfig): void {
    this.configuracao = configuracao;
  }

  async onExit(): Promise<void> {
    await mascararResultados(this.configuracao);
  }
}
