import { HttpResourceRequest } from '@angular/common/http';
import { withVendorMime } from '@uniplus/shared-core/http';

export interface ArquivoDoModeloDeDocumentoDto {
  readonly formato: 'PDF' | 'DOCX' | 'XLSX' | 'ODT' | 'ODS';
  readonly tamanhoEmBytes: number;
  readonly endereco: string;
}

export interface ModeloDeDocumentoPublicoDto {
  readonly nome: string;
  readonly descricao: string | null;
  readonly tipoDeDocumento: string;
  readonly codigoDoTipoDeDocumento: string;
  readonly arquivos: readonly ArquivoDoModeloDeDocumentoDto[];
}

export function modelosDeDocumentosRequest(basePath: string): HttpResourceRequest {
  return {
    url: `${basePath}/api/configuracao/modelos-documento`,
    context: withVendorMime('modelo-documento', 1),
  };
}
