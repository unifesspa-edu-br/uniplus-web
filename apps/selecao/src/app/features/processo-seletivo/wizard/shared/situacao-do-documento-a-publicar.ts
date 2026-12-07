import { faseDaSituacaoDoArquivo } from '@uniplus/shared-core/http';
import type { DocumentoAPublicarDto } from '@uniplus/shared-data/selecao';

import type { UploadItem } from '../modelos/identificacao.models';

export function estadoPelaSituacao(
  documento: Pick<DocumentoAPublicarDto, 'status' | 'mensagem'>,
): Partial<UploadItem> & Pick<UploadItem, 'fase' | 'progress'> {
  return {
    fase: faseDaSituacaoDoArquivo(documento.status.codigo) ?? 'erro',
    mensagem: documento.mensagem ?? undefined,
    etag: undefined,
    confirmacaoIndefinida: false,
    progress: 100,
  };
}

export function comSituacaoConsultada<T extends Pick<UploadItem, 'fase' | 'documentoAPublicarId'>>(
  item: T,
  documentos: readonly DocumentoAPublicarDto[],
): T {
  if (item.fase !== 'verificando') return item;
  const documento = documentos.find((atual) => atual.id === item.documentoAPublicarId);
  return documento === undefined ? item : { ...item, ...estadoPelaSituacao(documento) };
}
