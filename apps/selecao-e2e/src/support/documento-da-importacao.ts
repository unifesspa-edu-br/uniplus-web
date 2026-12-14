import { randomUUID } from 'node:crypto';
import { type Page, type Response } from '@playwright/test';
import { rascunhos } from '../fixtures/publicacao-do-rascunho';
import { garantirConcessao, garantirPerfil, unidadeDoCertame } from '@uniplus/shared-e2e';
import {
  ApiDaRetificacao,
  criarProcesso,
  PERSONA,
  prepararCatalogosDoRoteiro,
} from '../fixtures/retificacao-da-api';
import { arquivoComTexto } from './arquivo-da-importacao';

let documentoExportado: Promise<DocumentoDeTeste> | undefined;

export interface DocumentoDeTeste {
  identificacao: Record<string, unknown>;
  [propriedade: string]: unknown;
}

async function garantirAcessoParaExportar(): Promise<void> {
  const perfil = await garantirPerfil(
    'E2E importação — exportar a configuração',
    'Acesso fictício para exportar a configuração do processo de teste.',
    ['selecao:processos:configurar'],
  );
  await garantirConcessao(PERSONA, perfil, await unidadeDoCertame());
}

export async function lerDocumento(): Promise<DocumentoDeTeste> {
  await prepararCatalogosDoRoteiro();
  await garantirAcessoParaExportar();
  const processoId = await criarProcesso();
  const { documento: exportado } = await new ApiDaRetificacao(processoId).versao();
  const documento = exportado as Partial<DocumentoDeTeste>;
  if (!documento.identificacao) {
    throw new Error('O documento precisa conter uma identificação.');
  }
  return documento as DocumentoDeTeste;
}

function documentoDoProcessoCriado(): Promise<DocumentoDeTeste> {
  documentoExportado ??= lerDocumento().catch((erro: unknown) => {
    documentoExportado = undefined;
    throw erro;
  });
  return documentoExportado;
}

export async function prepararDocumento(): Promise<{ texto: string; nome: string }> {
  const documento = structuredClone(await documentoDoProcessoCriado());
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
