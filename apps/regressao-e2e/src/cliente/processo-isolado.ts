import { ErroMensagemSegura } from '../relatorio/erro-mensagem-segura';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { APIRequestContext } from '@playwright/test';
import type { ConfiguracaoAmbienteRegressao, EditalAlvo } from '../config/tipos';
import { obterTokenAcesso } from './autenticacao-api';
import { prepararDocumento } from './documento-configuracao';
import { publicarDocumento } from './documento-publicacao';
import { conferirResposta } from './respostas-publicacao';

export const CAMINHO_PROCESSOS = path.resolve('tmp/playwright/regressao-e2e/processos.json');

function lerDocumento(edital: EditalAlvo): Parameters<typeof prepararDocumento>[0] {
  const variavel =
    edital === 'PSR_2027' ? 'REGRESSAO_DOCUMENTO_PSR' : 'REGRESSAO_DOCUMENTO_MEDICINA';
  const caminho = process.env[variavel]?.trim();
  if (!caminho) throw new ErroMensagemSegura(`Informe ${variavel} para criar o processo isolado.`);
  return JSON.parse(fs.readFileSync(caminho, 'utf8')) as Parameters<typeof prepararDocumento>[0];
}

function lerSubstituicoes(): Record<string, string> {
  const caminho = process.env['REGRESSAO_SUBSTITUICOES']?.trim();
  if (!caminho) return {};
  const dados = JSON.parse(fs.readFileSync(caminho, 'utf8')) as Record<string, unknown>;
  if (
    !dados ||
    Array.isArray(dados) ||
    typeof dados !== 'object' ||
    Object.values(dados).some((valor) => typeof valor !== 'string')
  )
    throw new ErroMensagemSegura('As substituições devem ser um objeto de textos.');
  return dados as Record<string, string>;
}

const numerosUtilizados = new Set<number>();

function numeroDaPublicacao(): number {
  let numero = crypto.randomInt(9000, 10000);
  while (numerosUtilizados.has(numero)) numero = crypto.randomInt(9000, 10000);
  numerosUtilizados.add(numero);
  return numero;
}

function dadosPublicacao(documentoEditalId: string) {
  const hoje = new Date();
  return {
    numero: String(numeroDaPublicacao()),
    documentoEditalId,
    ato: {
      orgao: 'CEPS',
      serie: 'EDITAL',
      ano: hoje.getUTCFullYear(),
      dataDoAto: hoje.toISOString().slice(0, 10),
      assinante: 'Reitor da Unifesspa',
      tipoAtoCodigo: 'EDITAL_ABERTURA',
    },
  };
}

async function obterEtag(request: APIRequestContext, url: string, token: string): Promise<string> {
  const leitura = await request.get(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!leitura.ok())
    throw new ErroMensagemSegura(`Falha ao ler rascunho: HTTP ${leitura.status()}.`);
  const etag = leitura.headers()['etag'];
  if (!etag) throw new ErroMensagemSegura('Rascunho sem ETag.');
  return etag;
}

async function publicarRascunho(
  request: APIRequestContext,
  url: string,
  token: string,
  documentoId: string,
): Promise<void> {
  const headers = { Authorization: `Bearer ${token}` };
  const etag = await obterEtag(request, url, token);
  const resposta = await request.post(`${url}/publicacao`, {
    headers: { ...headers, 'If-Match': etag, 'Idempotency-Key': crypto.randomUUID() },
    data: dadosPublicacao(documentoId),
  });
  await conferirResposta(resposta, 'Falha ao publicar processo');
}

function prepararDocumentoDoEdital(edital: EditalAlvo) {
  return prepararDocumento(
    lerDocumento(edital),
    new Date(),
    crypto.randomUUID().slice(0, 8),
    lerSubstituicoes(),
  );
}

async function criarRascunho(
  request: APIRequestContext,
  url: string,
  token: string,
  edital: EditalAlvo,
): Promise<string> {
  const documento = prepararDocumentoDoEdital(edital);
  const headers = { Authorization: `Bearer ${token}`, 'Idempotency-Key': crypto.randomUUID() };
  const resposta = await request.post(url, { headers, data: documento });
  const corpo = await conferirResposta(resposta, 'Falha ao criar rascunho');
  if (typeof corpo['id'] !== 'string')
    throw new ErroMensagemSegura('Rascunho criado sem identificador.');
  return corpo['id'];
}

export async function provisionarProcesso(
  request: APIRequestContext,
  config: ConfiguracaoAmbienteRegressao,
  edital: EditalAlvo,
): Promise<string> {
  const existente = edital === 'PSR_2027' ? config.processoIdPsr : config.processoIdMedicina;
  if (existente) return existente;
  const token = await obterTokenAcesso(request, config, 'admin');
  const url = `${config.apiBaseUrl}/api/selecao/rascunhos-de-processos-seletivos`;
  const id = await criarRascunho(request, url, token, edital);
  const documentoId = await publicarDocumento(request, config, id, token);
  await publicarRascunho(request, `${url}/${id}`, token, documentoId);
  return id;
}

export async function resolverProcessoParaExecucao(
  _request: APIRequestContext,
  config: ConfiguracaoAmbienteRegressao,
  edital: EditalAlvo,
): Promise<string> {
  const existente = edital === 'PSR_2027' ? config.processoIdPsr : config.processoIdMedicina;
  if (existente) return existente;
  const processos = JSON.parse(fs.readFileSync(CAMINHO_PROCESSOS, 'utf8')) as Partial<
    Record<EditalAlvo, string>
  >;
  const id = processos[edital];
  if (!id) throw new ErroMensagemSegura(`Processo ${edital} não foi preparado.`);
  return id;
}
