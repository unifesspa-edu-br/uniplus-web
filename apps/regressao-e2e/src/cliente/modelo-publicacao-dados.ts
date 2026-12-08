import * as fs from 'node:fs';
import * as crypto from 'node:crypto';
import { expect, type APIRequestContext } from '@playwright/test';
import type { ConfiguracaoAmbienteRegressao } from '../config/tipos';
import { conferirDestino } from '../config/requisicoes-seguras';
import { ErroMensagemSegura } from '../relatorio/erro-mensagem-segura';

export interface TipoModelo {
  id: string;
  codigo: string;
  nome: string;
}
type Config = ConfiguracaoAmbienteRegressao;

function codigosExigidos(): Set<string> {
  const caminho = process.env['REGRESSAO_DOCUMENTO_PSR']?.trim();
  if (!caminho)
    throw new ErroMensagemSegura('Informe REGRESSAO_DOCUMENTO_PSR para o cenário de modelo.');
  const documento = JSON.parse(fs.readFileSync(caminho, 'utf8')) as Documento;
  const trocas = substituicoes();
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

function substituicoes(): Record<string, string> {
  const arquivo = process.env['REGRESSAO_SUBSTITUICOES']?.trim();
  return arquivo ? (JSON.parse(fs.readFileSync(arquivo, 'utf8')) as Record<string, string>) : {};
}

async function listar<T>(request: APIRequestContext, url: string, token: string): Promise<T[]> {
  const resposta = await request.get(url, {
    headers: { Authorization: `Bearer ${token}` },
    maxRedirects: 0,
  });
  if (!resposta.ok())
    throw new ErroMensagemSegura(`Falha ao consultar catálogo: HTTP ${resposta.status()}.`);
  const corpo: unknown = await resposta.json();
  if (!Array.isArray(corpo)) throw new ErroMensagemSegura('Consulta retornou uma lista inválida.');
  return corpo as T[];
}

async function tiposDoCatalogo(request: APIRequestContext, config: Config, token: string) {
  const base = `${config.apiBaseUrl}/api/configuracao/tipos-documento`;
  let url = `${base}?limit=100`;
  const tipos: TipoModelo[] = [];
  const visitados = new Set<string>();
  while (url && !visitados.has(url)) {
    visitados.add(url);
    const pagina = await paginaDeTipos(request, url, token);
    tipos.push(...pagina.tipos);
    url = pagina.proxima ? new URL(pagina.proxima, base).href : '';
    if (url) conferirDestino(url, config.ambiente);
  }
  if (url) throw new ErroMensagemSegura('Paginação de tipos repetida.');
  return tipos;
}

async function paginaDeTipos(request: APIRequestContext, url: string, token: string) {
  const resposta = await request.get(url, {
    headers: { Authorization: `Bearer ${token}` },
    maxRedirects: 0,
  });
  if (!resposta.ok())
    throw new ErroMensagemSegura(`Falha ao consultar tipos: HTTP ${resposta.status()}.`);
  const corpo: unknown = await resposta.json();
  if (!Array.isArray(corpo)) throw new ErroMensagemSegura('Catálogo de tipos inválido.');
  const proxima = resposta.headers()['link']?.match(/<([^>]+)>\s*;\s*rel="?next"?/i)?.[1];
  return { tipos: corpo as TipoModelo[], proxima };
}

export async function escolherTipo(request: APIRequestContext, config: Config, token: string) {
  const codigos = codigosExigidos();
  const tipos = (await tiposDoCatalogo(request, config, token)).filter((tipo) =>
    codigos.has(tipo.codigo),
  );
  if (!tipos.length) throw new ErroMensagemSegura('Nenhum tipo exigido pelo PSR está no catálogo.');
  for (const tipo of tipos) {
    const url = `${config.apiBaseUrl}/api/configuracao/admin/modelos-documento?tipoDeDocumentoId=${encodeURIComponent(tipo.id)}&situacao=ATIVO&limit=1`;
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
  const base = `${config.apiBaseUrl}/api/configuracao/admin/modelos-documento`;
  const filtro = `tipoDeDocumentoId=${encodeURIComponent(tipoId)}&situacao=ATIVO&limit=100`;
  const ativos = await listar<{ id: string; nome: string }>(request, `${base}?${filtro}`, token);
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
