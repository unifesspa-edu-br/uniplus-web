import type { Request, Route } from '@playwright/test';
import type { DocumentoDoRecursoDto } from '@uniplus/shared-data/selecao';
import type { JsonDaApi } from '@uniplus/shared-e2e';

export const ARQUIVO_ID = '0199e000-0000-7000-8000-0000000027a1';
export const EXIGENCIA_COMPLEMENTAR = '0199e000-0000-7000-8000-0000000026d1';
export const INSTANTE = '2027-01-27T14:05:09Z';
const APRESENTACAO_ID = '0199e000-0000-7000-8000-0000000027a2';

const arquivoConfirmado = {
  arquivoId: ARQUIVO_ID,
  apresentacaoId: APRESENTACAO_ID,
  exigenciaId: EXIGENCIA_COMPLEMENTAR,
  ocorrenciaId: null,
  tipoDeMidia: 'application/pdf',
  tamanhoBytes: 7,
  hashSha256: 'abc',
  confirmadoEm: INSTANTE,
  situacao: { codigo: 'EM_VERIFICACAO', rotulo: 'Em verificação' },
  mensagem: null,
  rotulo: 'Arquivo 1',
  nomeParaDownload: null,
  daCorrecaoPendente: false,
  retiradoNaCorrecaoPendente: false,
  acoes: { podeRemover: true },
};

const documentoConfirmado: JsonDaApi<DocumentoDoRecursoDto> = {
  arquivoId: ARQUIVO_ID,
  exigenciaId: EXIGENCIA_COMPLEMENTAR,
  nome: 'Documento complementar',
  rotulo: 'Arquivo 1',
  tipoDeMidia: 'application/pdf',
  tamanhoBytes: 7,
  confirmadoEm: INSTANTE,
  situacao: {
    codigo: 'EM_VERIFICACAO',
    rotulo: 'Em verificação',
  },
  mensagem: null,
  naVersaoAtual: false,
  retirado: false,
  podeAbrir: true,
  podeRetirar: true,
};

export interface DocumentosSimuladosDoRecurso {
  readonly etapasDoAnexo: string[];
  readonly documentos: JsonDaApi<DocumentoDoRecursoDto>[];
}

export function cabecalhos(pedido: Request): Record<string, string> {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'access-control-allow-headers':
      pedido.headers()['access-control-request-headers'] ??
      'authorization, accept, content-type, idempotency-key, if-match',
    'access-control-expose-headers': 'ETag',
  };
}

function dadosParaEnvioDoDocumento() {
  return {
    arquivoId: ARQUIVO_ID,
    apresentacaoId: APRESENTACAO_ID,
    urlUpload: 'http://armazenamento.test/arquivo',
    contentTypeExigido: 'application/pdf',
    expiraEm: '2999-01-01T00:00:00Z',
  };
}

function acrescentarDocumento(api: DocumentosSimuladosDoRecurso): void {
  const existente = api.documentos.findIndex((d) => d.arquivoId === documentoConfirmado.arquivoId);
  if (existente >= 0) api.documentos[existente] = documentoConfirmado;
  else api.documentos.push(documentoConfirmado);
}

export function responderEnvioDeDocumento(
  rota: Route,
  api: DocumentosSimuladosDoRecurso,
): Promise<void> {
  const pedido = rota.request();
  const confirmacao = pedido.url().endsWith('/confirmacao');
  api.etapasDoAnexo.push(confirmacao ? 'confirmar' : 'iniciar');
  if (confirmacao) acrescentarDocumento(api);
  const json = confirmacao ? arquivoConfirmado : dadosParaEnvioDoDocumento();
  return rota.fulfill({
    status: confirmacao ? 200 : 201,
    headers: cabecalhos(pedido),
    json,
  });
}
