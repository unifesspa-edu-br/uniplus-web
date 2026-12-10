import '@angular/compiler';
import { codigoDaResposta } from '@uniplus/shared-inscricao/formulario';
import { PRAZO_DISPONIBILIDADE_ARQUIVO_MS } from './prazos';
import { enviarPelaUrlAssinada, ErroEnvioArquivo } from '@uniplus/shared-e2e';
import { CAMINHO_PDF_TESTE } from '../dados/carregar-cenarios';
import { ErroMensagemSegura as ErroSeguro } from '../relatorio/erro-mensagem-segura';
import { cabecalhosLeitura, cabecalhosEscrita } from './cabecalhos';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { type APIRequestContext } from '@playwright/test';
import { validarDestino } from '../config/ambiente';
import type { ConfiguracaoAmbienteRegressao } from '../config/tipos';
import { conferirResposta, identificadorSeguro } from './respostas-publicacao';

const DADOS_DOCUMENTO = {
  finalidade: 'DOCUMENTO_DO_EDITAL',
  nomeArquivo: 'edital.pdf',
  tipoDeMidia: 'application/pdf',
};

interface DocumentoEnviado {
  id: string;
  status: string | { codigo: string };
  motivoDaRecusa?: string;
  mensagem?: string;
}

export function lerSituacaoDocumento(status: DocumentoEnviado['status']): string {
  return codigoDaResposta(status);
}

function conferirRecusa(documento: DocumentoEnviado | undefined): void {
  if (
    documento &&
    ['RECUSADO', 'REENVIO_NECESSARIO'].includes(lerSituacaoDocumento(documento.status))
  ) {
    throw new Error(`Documento recusado: código ${identificadorSeguro(documento.motivoDaRecusa)}.`);
  }
}

async function enviarArquivo(
  url: string,
  tipo: string,
  config: ConfiguracaoAmbienteRegressao,
): Promise<string> {
  const destino = validarDestino('URL de envio', url, config.ambiente).href;
  const arquivo = fs.readFileSync(path.resolve(CAMINHO_PDF_TESTE));
  return enviarPelaUrlAssinada(destino, tipo, arquivo).catch((erro: unknown) => {
    throw erroSeguroDoEnvio(erro);
  });
}

function erroSeguroDoEnvio(erro: unknown): unknown {
  if (!(erro instanceof ErroEnvioArquivo)) return erro;
  const detalhe = erro.status === null ? 'cabeçalho ETag ausente' : `HTTP ${erro.status}`;
  return new ErroSeguro(`Falha ao enviar documento: ${detalhe}.`);
}

async function consultarDocumento(
  request: APIRequestContext,
  url: string,
  token: string,
  id: string,
): Promise<DocumentoEnviado | undefined> {
  const headers = cabecalhosLeitura(token, 'application/vnd.uniplus.documento-a-publicar.v1+json');
  const resposta = await request.get(url, { headers });
  if (!resposta.ok())
    throw new ErroSeguro(`Falha ao consultar documento: HTTP ${resposta.status()}.`);
  return ((await resposta.json()) as DocumentoEnviado[]).find((item) => item.id === id);
}

async function aguardarConfirmacao(
  request: APIRequestContext,
  url: string,
  token: string,
  id: string,
): Promise<void> {
  const limite = Date.now() + PRAZO_DISPONIBILIDADE_ARQUIVO_MS;
  while (Date.now() < limite) {
    const documento = await consultarDocumento(request, url, token, id);
    if (documento && lerSituacaoDocumento(documento.status) === 'CONFIRMADO') return;
    conferirRecusa(documento);
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
  throw new ErroSeguro('Prazo de confirmação do documento esgotado.');
}

async function iniciarEnvio(
  request: APIRequestContext,
  url: string,
  token: string,
): Promise<Record<string, unknown>> {
  const headers = cabecalhosEscrita(token);
  const data = DADOS_DOCUMENTO;
  return conferirResposta(
    await request.post(url, { headers, data }),
    'Falha ao iniciar envio do documento',
  );
}

async function confirmarDocumento(
  request: APIRequestContext,
  url: string,
  token: string,
  etag: string,
): Promise<void> {
  const headers = cabecalhosEscrita(token);
  const resposta = await request.post(url, { headers, data: { etag } });
  await conferirResposta(resposta, 'Falha ao confirmar documento');
}

function enviarDocumentoPreparado(
  dados: Record<string, unknown>,
  config: ConfiguracaoAmbienteRegressao,
): Promise<string> {
  return enviarArquivo(String(dados['urlUpload']), String(dados['contentTypeExigido']), config);
}

export async function publicarDocumento(
  request: APIRequestContext,
  config: ConfiguracaoAmbienteRegressao,
  processoId: string,
  token: string,
): Promise<string> {
  const url = `${config.apiBaseUrl}/api/selecao/processos-seletivos/${processoId}/documentos-a-publicar`;
  const dados = await iniciarEnvio(request, url, token);
  const id = String(dados['documentoAPublicarId']);
  const etag = await enviarDocumentoPreparado(dados, config);
  await confirmarDocumento(request, `${url}/${id}/confirmacao`, token, etag);
  await aguardarConfirmacao(request, url, token, id);
  return id;
}
