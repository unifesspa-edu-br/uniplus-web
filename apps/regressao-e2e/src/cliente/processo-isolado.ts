import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { APIRequestContext } from '@playwright/test';
import type { ConfiguracaoAmbienteRegressao, EditalAlvo } from '../config/tipos';
import { obterTokenAcesso } from './autenticacao-api';

interface RascunhoCriadoApi {
  readonly id: string;
}

const cacheProcessos = new Map<EditalAlvo, string>();

function caminhoDocumentoV1(edital: EditalAlvo): string {
  const dir = (process.env['REGRESSAO_FONTE_V1_DIR'] ?? '').trim();
  if (!dir) {
    throw new Error(
      'Modo isolado requer REGRESSAO_FONTE_V1_DIR apontando para os documentos v1 (ou informe PROCESSO_ID_PSR / PROCESSO_ID_MEDICINA).',
    );
  }
  const nome =
    edital === 'PSR_2027' ? 'psr-2027-edital-50.v1.json' : 'medicina-2027-edital-51.v1.json';
  return path.join(dir, nome);
}

function clonarComIdentificadorUnico(edital: EditalAlvo): Record<string, unknown> {
  const bruto = fs.readFileSync(caminhoDocumentoV1(edital), 'utf-8');
  const doc = JSON.parse(bruto) as Record<string, unknown>;
  const sufixo = crypto.randomUUID().slice(0, 8);
  const ident = doc['identificacao'] as Record<string, unknown>;
  ident['nome'] = `${String(ident['nome'])} [regressao-${sufixo}]`;
  ident['identificadorLegivel'] = `${String(ident['identificadorLegivel'])}-reg-${sufixo}`;
  return doc;
}

function cabecalhosCriacaoRascunho(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'Idempotency-Key': crypto.randomUUID(),
  };
}

async function criarRascunhoIsolado(
  request: APIRequestContext,
  apiBaseUrl: string,
  token: string,
  documento: Record<string, unknown>,
): Promise<{ readonly id: string; readonly etag: string }> {
  const url = `${apiBaseUrl}/api/selecao/rascunhos-de-processos-seletivos`;
  const headers = cabecalhosCriacaoRascunho(token);
  const resp = await request.post(url, { headers, data: documento });
  if (!resp.ok()) {
    throw new Error(`Falha ao criar rascunho isolado: HTTP ${resp.status()}.`);
  }
  const corpo = (await resp.json()) as RascunhoCriadoApi;
  return { id: corpo.id, etag: resp.headers()['etag'] ?? '' };
}

const ATO_PADRAO_ISOLADO = {
  orgao: 'CEPS',
  serie: 'EDITAL',
  ano: 2026,
  dataDoAto: '2026-12-02',
  assinante: 'Reitor da Unifesspa',
  tipoAtoCodigo: 'EDITAL_ABERTURA',
} as const;

function corpoPublicacaoIsolada(): Record<string, unknown> {
  const documentoEditalId = (process.env['REGRESSAO_DOCUMENTO_EDITAL_ID'] ?? '').trim();
  if (!documentoEditalId) {
    throw new Error('Modo isolado requer REGRESSAO_DOCUMENTO_EDITAL_ID para publicar o rascunho.');
  }
  return { documentoEditalId, ato: ATO_PADRAO_ISOLADO };
}

function cabecalhosPublicacao(token: string, etag: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    'If-Match': etag,
    'Idempotency-Key': crypto.randomUUID(),
  };
}

async function publicarRascunhoIsolado(
  request: APIRequestContext,
  config: ConfiguracaoAmbienteRegressao,
  token: string,
  rascunho: { readonly id: string; readonly etag: string },
): Promise<void> {
  const url = `${config.apiBaseUrl}/api/selecao/rascunhos-de-processos-seletivos/${rascunho.id}/publicacao`;
  const headers = cabecalhosPublicacao(token, rascunho.etag);
  const resp = await request.post(url, { headers, data: corpoPublicacaoIsolada() });
  if (!resp.ok()) {
    throw new Error(`Falha ao publicar processo isolado: HTTP ${resp.status()}.`);
  }
}

async function provisionarProcessoIsolado(
  request: APIRequestContext,
  config: ConfiguracaoAmbienteRegressao,
  edital: EditalAlvo,
): Promise<string> {
  const tokenAdmin = await obterTokenAcesso(request, config, 'admin');
  const doc = clonarComIdentificadorUnico(edital);
  const rascunho = await criarRascunhoIsolado(request, config.apiBaseUrl, tokenAdmin, doc);
  await publicarRascunhoIsolado(request, config, tokenAdmin, rascunho);
  cacheProcessos.set(edital, rascunho.id);
  return rascunho.id;
}

export async function resolverProcessoParaExecucao(
  request: APIRequestContext,
  config: ConfiguracaoAmbienteRegressao,
  edital: EditalAlvo,
): Promise<string> {
  const existente = edital === 'PSR_2027' ? config.processoIdPsr : config.processoIdMedicina;
  if (existente) {
    return existente;
  }
  return cacheProcessos.get(edital) ?? provisionarProcessoIsolado(request, config, edital);
}
