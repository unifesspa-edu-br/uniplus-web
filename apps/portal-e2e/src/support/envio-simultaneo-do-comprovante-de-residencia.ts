import { randomUUID } from 'node:crypto';
import { expect, type APIRequestContext, type APIResponse, type Response } from '@playwright/test';
import { PDF_MINIMO } from '@uniplus/shared-e2e';
import { API_URL } from './persona-da-inscricao';

const enderecoDosEnviosDeDocumentos = (processoId: string): string =>
  `${API_URL}/api/selecao/processos-seletivos/${processoId}/inscricao/documentos/envios`;
type ContextoDoProcesso = { request: APIRequestContext; processoId: string };
type DocumentoExigidoNaInscricao = { exigenciaId: string; tipoDocumentoCodigo: string };
type AvaliacaoDeDocumentosDaInscricao = {
  avaliacao: {
    documentos: { fases: { codigo: string; documentos: DocumentoExigidoNaInscricao[] }[] };
  };
};
type DestinoDoArquivoDoComprovante = {
  arquivoId: string;
  urlUpload: string;
  contentTypeExigido: string;
};

export async function obterAutorizacaoEExigenciaDoComprovante(
  respostaDaGravacaoDoRascunho: Response,
): Promise<{ autorizacao: string; exigenciaId: string }> {
  const autorizacao = (await respostaDaGravacaoDoRascunho.request().allHeaders())['authorization'];
  if (!autorizacao?.startsWith('Bearer ')) throw new Error('A sessão não enviou autorização.');
  const exigenciaId = await obterExigenciaDoComprovante(respostaDaGravacaoDoRascunho);
  return { autorizacao, exigenciaId };
}

async function obterExigenciaDoComprovante(
  respostaDaGravacaoDoRascunho: Response,
): Promise<string> {
  const avaliacaoDaInscricao =
    (await respostaDaGravacaoDoRascunho.json()) as AvaliacaoDeDocumentosDaInscricao;
  const faseDaInscricao = avaliacaoDaInscricao.avaliacao.documentos.fases.find(
    (fase) => fase.codigo === 'INSCRICAO',
  );
  const exigenciaDoComprovante = faseDaInscricao?.documentos.find(
    (exigencia) => exigencia.tipoDocumentoCodigo === 'COMPROVANTE_RESIDENCIA',
  );
  if (!exigenciaDoComprovante)
    throw new Error('Comprovante de residência não exigido na inscrição.');
  return exigenciaDoComprovante.exigenciaId;
}

async function solicitarEnvioDoComprovante(
  contexto: ContextoDoProcesso,
  autorizacao: string,
  exigenciaId: string,
  chaveDoEnvio: string,
): Promise<APIResponse> {
  return contexto.request.post(enderecoDosEnviosDeDocumentos(contexto.processoId), {
    headers: { Authorization: autorizacao, 'Idempotency-Key': chaveDoEnvio },
    data: { exigenciaId, tipoDeMidia: 'application/pdf', tamanhoBytes: PDF_MINIMO.length },
  });
}

const CODIGO_DE_INSCRICAO_ALTERADA = 'uniplus.selecao.documento_da_inscricao.inscricao_alterada';

async function conferirRespostaDaSolicitacaoDeEnvio(respostaDoEnvio: APIResponse): Promise<void> {
  const statusDoEnvio = respostaDoEnvio.status();
  if (statusDoEnvio >= 200 && statusDoEnvio < 300) return;
  expect(statusDoEnvio, 'A recusa deve ser um conflito de inscrição alterada.').toBe(409);
  const erroDaSolicitacaoDeEnvio = (await respostaDoEnvio.json()) as {
    code?: string;
    errors?: { code: string }[];
  };
  expect(
    erroDaSolicitacaoDeEnvio.code === CODIGO_DE_INSCRICAO_ALTERADA ||
      !!erroDaSolicitacaoDeEnvio.errors?.some((e) => e.code === CODIGO_DE_INSCRICAO_ALTERADA),
  ).toBe(true);
}

async function solicitarDoisEnviosSimultaneos(
  contexto: ContextoDoProcesso,
  autorizacao: string,
  exigenciaId: string,
) {
  const chavesDosEnvios = [randomUUID(), randomUUID()];
  const respostasDosEnvios = await Promise.all(
    chavesDosEnvios.map((chaveDoEnvio) =>
      solicitarEnvioDoComprovante(contexto, autorizacao, exigenciaId, chaveDoEnvio),
    ),
  );
  for (const respostaDoEnvio of respostasDosEnvios)
    await conferirRespostaDaSolicitacaoDeEnvio(respostaDoEnvio);
  return { chavesDosEnvios, respostasDosEnvios };
}

async function repetirEnvioRecusadoPorConflito(
  contexto: ContextoDoProcesso,
  autorizacao: string,
  exigenciaId: string,
  chaveDoEnvio: string,
): Promise<APIResponse> {
  const respostaDaRepeticaoDoEnvio = await solicitarEnvioDoComprovante(
    contexto,
    autorizacao,
    exigenciaId,
    chaveDoEnvio,
  );
  conferirRepeticao(respostaDaRepeticaoDoEnvio);
  return respostaDaRepeticaoDoEnvio;
}

function conferirRepeticao(resposta: APIResponse): void {
  expect(resposta.status(), 'A repetição da chave liberada deve criar um envio.').toBe(201);
}

function registrarEnviosAceitosEIdentificarConflito(
  respostasDosEnvios: APIResponse[],
  enviosAceitos: APIResponse[],
): number {
  enviosAceitos.push(...respostasDosEnvios.filter((r) => r.status() >= 200 && r.status() < 300));
  return respostasDosEnvios.findIndex((r) => r.status() === 409);
}

export async function disputarEnviosDoComprovante(
  request: APIRequestContext,
  processoId: string,
  autorizacao: string,
  exigenciaId: string,
): Promise<APIResponse[]> {
  const enviosAceitos: APIResponse[] = [];
  for (let tentativa = 0; tentativa < 5; tentativa++) {
    if (await tentarDisputa({ request, processoId }, autorizacao, exigenciaId, enviosAceitos))
      return enviosAceitos;
  }
  throw new Error('Nenhum par apresentou sucesso e conflito em cinco tentativas.');
}

async function tentarDisputa(
  contexto: ContextoDoProcesso,
  auth: string,
  id: string,
  aceitos: APIResponse[],
): Promise<boolean> {
  const { chavesDosEnvios: chaves, respostasDosEnvios: respostas } =
    await solicitarDoisEnviosSimultaneos(contexto, auth, id);
  const indice = registrarEnviosAceitosEIdentificarConflito(respostas, aceitos);
  if (indice < 0 || respostas.every((r) => r.status() === 409)) return false;
  aceitos.push(await repetirEnvioRecusadoPorConflito(contexto, auth, id, chaves[indice]));
  return true;
}

async function enviarArquivoDoComprovante(
  request: APIRequestContext,
  destinoDoArquivoDoComprovante: DestinoDoArquivoDoComprovante,
): Promise<string> {
  const respostaDoEnvioDoArquivo = await request.put(destinoDoArquivoDoComprovante.urlUpload, {
    headers: { 'Content-Type': destinoDoArquivoDoComprovante.contentTypeExigido },
    data: PDF_MINIMO,
  });
  expect(respostaDoEnvioDoArquivo.status()).toBeGreaterThanOrEqual(200);
  expect(respostaDoEnvioDoArquivo.status()).toBeLessThan(300);
  const etag = respostaDoEnvioDoArquivo.headers()['etag'];
  if (!etag) throw new Error('O armazenamento não retornou ETag.');
  return etag;
}

export async function confirmarEnvioDoComprovante(
  request: APIRequestContext,
  processoId: string,
  autorizacao: string,
  respostaDoEnvio: APIResponse,
): Promise<void> {
  const destinoDoArquivoDoComprovante =
    (await respostaDoEnvio.json()) as DestinoDoArquivoDoComprovante;
  const etag = await enviarArquivoDoComprovante(request, destinoDoArquivoDoComprovante);
  const url = `${enderecoDosEnviosDeDocumentos(processoId)}/${destinoDoArquivoDoComprovante.arquivoId}/confirmacao`;
  await confirmarArquivo(request, autorizacao, url, etag);
}

async function confirmarArquivo(
  request: APIRequestContext,
  autorizacao: string,
  url: string,
  etag: string,
): Promise<void> {
  const confirmacao = await request.post(url, {
    headers: { Authorization: autorizacao, 'Idempotency-Key': randomUUID() },
    data: { etag },
  });
  expect(confirmacao.status()).toBe(200);
}
