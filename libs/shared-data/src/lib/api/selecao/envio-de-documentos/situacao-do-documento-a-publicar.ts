import { faseDaSituacaoDoArquivo } from '@uniplus/shared-core/http';

import type { EstadoDoEnvio } from './envio-de-arquivo';
import type { SituacaoDoEnvio } from './rotas-do-envio';

export function estadoPelaSituacao(
  documento: Pick<SituacaoDoEnvio, 'status' | 'mensagem'>,
): Partial<EstadoDoEnvio> & Pick<EstadoDoEnvio, 'fase' | 'progress'> {
  return {
    fase: faseDaSituacaoDoArquivo(documento.status.codigo) ?? 'erro',
    mensagem: documento.mensagem ?? undefined,
    etag: undefined,
    confirmacaoIndefinida: false,
    progress: 100,
  };
}

export function comSituacaoConsultada<
  T extends Pick<EstadoDoEnvio, 'fase' | 'documentoAPublicarId'>,
>(item: T, documentos: readonly SituacaoDoEnvio[]): T {
  if (item.fase !== 'verificando') return item;
  const documento = documentos.find((atual) => atual.id === item.documentoAPublicarId);
  return documento === undefined ? item : { ...item, ...estadoPelaSituacao(documento) };
}
