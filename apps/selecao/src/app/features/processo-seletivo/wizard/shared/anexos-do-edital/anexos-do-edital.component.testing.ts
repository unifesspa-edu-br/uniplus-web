import { type HttpTestingController, type TestRequest } from '@angular/common/http/testing';
import { documentoConfirmado } from '../anexo-edital/anexo-edital.testing';
import { StatusArquivoEnviadoCodigo, type AnexoDoEditalDto } from '@uniplus/shared-data/selecao';

export function anexoDoServidor(
  documentoId: string,
  nomeArquivo: string,
  ordem: number,
): AnexoDoEditalDto {
  return {
    documentoId,
    nome: nomeArquivo.replace(/\.[^.]+$/, ''),
    nomeArquivo,
    ordem,
    formato: { codigo: 'PDF' as AnexoDoEditalDto['formato']['codigo'], rotulo: 'PDF' },
    situacao: { codigo: StatusArquivoEnviadoCodigo.CONFIRMADO, rotulo: 'Confirmado' },
  };
}

export const BASE = 'http://localhost:5000';
export const PROCESSO_ID = '01960000-0000-7000-0000-0000000005aa';
export const DOCUMENTO_A = '01960000-0000-7000-0000-0000000005d1';
export const DOCUMENTO_B = '01960000-0000-7000-0000-0000000005d2';
export const URL_A = 'http://localhost:9000/uniplus-selecao/anexos/a?X-Amz-Signature=a';
export const URL_B = 'http://localhost:9000/uniplus-selecao/anexos/b?X-Amz-Signature=b';
export const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const ATO_ID = '01960000-0000-7000-0000-0000000005e1';
export const ATO_DA_RETIFICACAO = '01960000-0000-7000-0000-0000000005e2';
export const ROTA_ATOS = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}/atos`;
export const ROTA_DOCUMENTOS = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}/documentos-a-publicar`;
export function arquivo(nome: string): File {
  return new File([new Uint8Array(2048).fill(37)], nome);
}
export function tick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
export function problema(status: number, code: string, title: string) {
  return {
    body: { type: 'about:blank', title, status, code, traceId: 'trace-1' },
    opts: {
      status,
      statusText: title,
      headers: { 'Content-Type': 'application/problem+json' },
    },
  };
}
export function iniciacao(
  documentoAPublicarId: string,
  urlUpload: string,
  contentTypeExigido: string,
) {
  return {
    documentoAPublicarId,
    urlUpload,
    contentTypeExigido,
    expiraEm: new Date(Date.now() + 900_000).toISOString(),
  };
}
export function registrarNoServidor(
  confirmacao: TestRequest,
  nomeArquivo: string,
  servidor: AnexoDoEditalDto[],
): void {
  const documentoId = confirmacao.request.url.split('/').at(-2) ?? '';
  servidor.push(anexoDoServidor(documentoId, nomeArquivo, servidor.length + 1));
}
export async function confirmarAnexo(
  { servidor, controller }: { servidor: AnexoDoEditalDto[]; controller: HttpTestingController },
  confirmacao: TestRequest,
  documento: ReturnType<typeof documentoConfirmado>,
  nomeArquivo: string,
): Promise<void> {
  registrarNoServidor(confirmacao, nomeArquivo, servidor);
  confirmacao.flush(documento);
  await tick();
  controller.expectNone((r) => r.method === 'GET' && r.url === ROTA_DOCUMENTOS);
}
