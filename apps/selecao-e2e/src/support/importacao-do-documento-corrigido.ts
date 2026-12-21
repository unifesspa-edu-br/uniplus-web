import { expect, type Page, type Route } from '@playwright/test';
import { arquivoComTexto } from './arquivo-da-importacao';
import { rascunhos } from '../fixtures/publicacao-do-rascunho';
import { PROCESSO_ID } from '../fixtures/processo-da-revisao';
import { CORS_HEADERS } from './api-da-revisao';
import { prepararSeletorDeArquivo } from './seletor-de-arquivo';

export const botaoImportarDocumentoCorrigido = (pagina: Page) =>
  pagina.getByRole('button', { name: 'Importar documento corrigido', exact: true });

export function documentoCorrigido(texto: string, nome: string): string {
  const documento = JSON.parse(texto) as {
    identificacao: { nome: string };
    etapas: { nome: string }[];
  };
  documento.identificacao.nome = nome;
  documento.etapas[0].nome = 'Etapa corrigida de exemplo';
  return JSON.stringify(documento, null, 2);
}

export async function escolherDocumentoCorrigido(pagina: Page, texto: string): Promise<void> {
  const escolha = prepararSeletorDeArquivo(pagina);
  const importar = botaoImportarDocumentoCorrigido(pagina);
  await expect(importar).toBeEnabled();
  await importar.click();
  await (await escolha).setFiles(arquivoComTexto(texto));
}

const CABECALHOS_DA_CORRECAO = {
  ...CORS_HEADERS,
  'access-control-allow-methods': 'GET, PUT, OPTIONS',
  'access-control-allow-headers': '*',
};

async function responderImportacaoCorrigida(rota: Route): Promise<void> {
  if (rota.request().method() === 'OPTIONS') {
    return rota.fulfill({ status: 204, headers: CABECALHOS_DA_CORRECAO });
  }
  if (rota.request().method() !== 'PUT') return rota.fallback();
  await rota.fulfill({
    status: 200,
    headers: { ...CORS_HEADERS, 'content-type': 'application/json' },
    body: JSON.stringify({ id: PROCESSO_ID, revisao: 2, diagnosticos: [] }),
  });
}

export async function simularImportacaoCorrigida(pagina: Page): Promise<void> {
  await pagina.route(`**${rascunhos}/${PROCESSO_ID}`, responderImportacaoCorrigida);
}

export async function conferirResultadoDaImportacaoCorrigida(pagina: Page): Promise<void> {
  const titulo = pagina.getByRole('heading', { name: 'Documento corrigido importado' });
  await expect(titulo).toBeVisible();
  await expect(titulo).toBeFocused();
}
