import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { type Page, type Response } from '@playwright/test';
import { rascunhos } from '../fixtures/publicacao-do-rascunho';
import { arquivoComTexto } from './arquivo-da-importacao';

const ARQUIVO = process.env['E2E_DOCUMENTO_DA_IMPORTACAO'];

export interface DocumentoDeTeste {
  identificacao: Record<string, unknown>;
  [propriedade: string]: unknown;
}

export async function lerDocumento(): Promise<DocumentoDeTeste> {
  if (!ARQUIVO) {
    throw new Error('Informe em E2E_DOCUMENTO_DA_IMPORTACAO o caminho do documento a importar.');
  }
  const documento = JSON.parse(await readFile(ARQUIVO, 'utf8')) as Partial<DocumentoDeTeste>;
  if (!documento.identificacao) {
    throw new Error('O documento precisa conter uma identificação.');
  }
  return documento as DocumentoDeTeste;
}

export async function prepararDocumento(): Promise<{ texto: string; nome: string }> {
  const documento = await lerDocumento();
  const identificador = randomUUID();
  const nome = `Teste de ponta a ponta ${identificador}`;
  documento.identificacao['nome'] = nome;
  documento.identificacao['identificadorLegivel'] = `teste-${identificador}`;
  return { texto: JSON.stringify(documento, null, 2), nome };
}

export function respostaDaImportacao(resposta: Response): boolean {
  return new URL(resposta.url()).pathname === rascunhos && resposta.request().method() === 'POST';
}

export async function escolherArquivo(pagina: Page, texto: string): Promise<Response> {
  const resposta = pagina.waitForResponse(respostaDaImportacao);
  await pagina.locator('input[type=file]').setInputFiles(arquivoComTexto(texto));
  return resposta;
}
