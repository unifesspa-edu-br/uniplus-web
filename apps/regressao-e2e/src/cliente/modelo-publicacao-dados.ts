import type { TipoDocumentoDto } from '@uniplus/shared-data/configuracao';
import '@angular/compiler';
import { parseLink } from '@uniplus/shared-core/http';
import { lerDocumento, lerSubstituicoes } from './documento-configuracao';
import * as crypto from 'node:crypto';
import { expect, type APIRequestContext } from '@playwright/test';
import type { ConfiguracaoAmbienteRegressao } from '../config/tipos';
import { validarDestinoDoProxy } from '../config/proxy-seguro';
import { ErroMensagemSegura } from '../relatorio/erro-mensagem-segura';

export type TipoModelo = Pick<TipoDocumentoDto, 'id' | 'codigo' | 'nome'>;
type Config = ConfiguracaoAmbienteRegressao;

function codigosExigidos(): Set<string> {
  const documento = lerDocumento('PSR_2027') as Documento;
  const trocas = lerSubstituicoes();
  const secao = documento.documentosExigidos;
  const chaves = chavesCitadas(secao?.regrasDeComprovacao ?? []);
  const itens = (secao?.exigencias ?? []).filter((item) => chaves.has(item.chave));
  return new Set(
    itens.flatMap(({ tipoDocumentoCodigo: codigo }) => (codigo ? [trocas[codigo] ?? codigo] : [])),
  );
}

type Regra = { forma?: string; exigenciaChave?: string; itens?: Regra[] };
type Documento = {
  documentosExigidos?: {
    exigencias?: { chave: string; tipoDocumentoCodigo?: string }[];
    regrasDeComprovacao?: Regra[];
  };
};

function chavesCitadas(regras: Regra[]): Set<string> {
  return new Set(
    regras.flatMap((regra) => [
      ...(regra.forma === 'DOCUMENTO' && regra.exigenciaChave ? [regra.exigenciaChave] : []),
      ...chavesCitadas(regra.itens ?? []),
    ]),
  );
}

const MENSAGENS_CATALOGO = {
  consulta: 'Falha ao consultar catálogo',
  invalida: 'Consulta retornou uma lista inválida.',
};
const MENSAGENS_TIPOS = {
  consulta: 'Falha ao consultar tipos',
  invalida: 'Catálogo de tipos inválido.',
};

async function consultarPagina<T>(
  request: APIRequestContext,
  url: string,
  token: string,
  mensagens: { consulta: string; invalida: string },
) {
  const headers = { Authorization: `Bearer ${token}` };
  const resposta = await request.get(url, { headers, maxRedirects: 0 });
  if (!resposta.ok())
    throw new ErroMensagemSegura(`${mensagens.consulta}: HTTP ${resposta.status()}.`);
  const corpo: unknown = await resposta.json();
  if (!Array.isArray(corpo)) throw new ErroMensagemSegura(mensagens.invalida);
  const proxima = parseLink(resposta.headers()['link'] ?? '').get('next')?.uri;
  return { itens: corpo as T[], proxima };
}

async function listar<T>(request: APIRequestContext, url: string, token: string): Promise<T[]> {
  const pagina = await consultarPagina<T>(request, url, token, MENSAGENS_CATALOGO);
  return pagina.itens;
}

export async function tiposDoCatalogo(request: APIRequestContext, config: Config, token: string) {
  const base = `${config.apiBaseUrl}/api/configuracao/tipos-documento`;
  let url = `${base}?limit=100`;
  const tipos: TipoModelo[] = [];
  const visitados = new Set<string>();
  while (url && !visitados.has(url)) {
    visitados.add(url);
    const pagina = await consultarPagina<TipoModelo>(request, url, token, MENSAGENS_TIPOS);
    tipos.push(...pagina.itens);
    url = pagina.proxima ? new URL(pagina.proxima, base).href : '';
    if (url) validarDestinoDoProxy(url, config.ambiente);
  }
  if (url) throw new ErroMensagemSegura('Paginação de tipos repetida.');
  return tipos;
}

function baseModelosAdministrativos(config: Config): string {
  return `${config.apiBaseUrl}/api/configuracao/admin/modelos-documento`;
}

function urlModelosAtivos(config: Config, tipoId: string, limite: number): string {
  const base = baseModelosAdministrativos(config);
  return `${base}?tipoDeDocumentoId=${encodeURIComponent(tipoId)}&situacao=ATIVO&limit=${limite}`;
}

export async function escolherTipo(request: APIRequestContext, config: Config, token: string) {
  const codigos = codigosExigidos();
  const tipos = (await tiposDoCatalogo(request, config, token)).filter((tipo) =>
    codigos.has(tipo.codigo),
  );
  if (!tipos.length) throw new ErroMensagemSegura('Nenhum tipo exigido pelo PSR está no catálogo.');
  for (const tipo of tipos) {
    const url = urlModelosAtivos(config, tipo.id, 1);
    if (!(await listar(request, url, token)).length) return tipo;
  }
  throw new ErroMensagemSegura(
    'Todos os tipos exigidos pelo documento PSR já possuem modelo ativo.',
  );
}

/** A publicação só guarda o modelo cujo arquivo já foi copiado para a área pública, o que vem depois da ativação. */
export async function esperarNaListaPublica(
  request: APIRequestContext,
  config: Config,
  token: string,
  nome: string,
): Promise<void> {
  const url = `${config.apiBaseUrl}/api/configuracao/modelos-documento`;
  await expect
    .poll(
      async () =>
        (await listar<{ nome: string }>(request, url, token)).some((item) => item.nome === nome),
      { timeout: 180000, message: 'O modelo ativado não chegou à lista pública.' },
    )
    .toBe(true);
}

/** Procura pelo nome único da execução: não depende de ter lido a resposta do cadastro. */
export async function inativarCriado(
  request: APIRequestContext,
  config: Config,
  token: string,
  { tipoId, nome }: { tipoId: string; nome: string },
): Promise<void> {
  const base = baseModelosAdministrativos(config);
  const url = urlModelosAtivos(config, tipoId, 100);
  const ativos = await listar<{ id: string; nome: string }>(request, url, token);
  for (const { id } of ativos.filter((modelo) => modelo.nome === nome))
    await enviarInativacao(request, `${base}/${encodeURIComponent(id)}`, {
      Authorization: `Bearer ${token}`,
    });
}

async function enviarInativacao(
  request: APIRequestContext,
  url: string,
  headers: Record<string, string>,
) {
  const resposta = await request.post(`${url}/inativacao`, {
    headers: { ...headers, 'Idempotency-Key': crypto.randomUUID() },
    maxRedirects: 0,
  });
  if (!resposta.ok())
    throw new ErroMensagemSegura(`Falha ao inativar modelo criado: HTTP ${resposta.status()}.`);
}
