import type { DocumentoDoAtoDto } from '@uniplus/shared-data/selecao';
import { extensaoDoArquivo } from '@uniplus/shared-data/envio-de-documentos';

export interface AnexoEmConsulta {
  readonly chave: string;
  readonly documentoAPublicarId: string | null;
  readonly nome: string;
  readonly arquivo: string;
  readonly formato: string;
}

export function formatoDoArquivo(nomeArquivo: string): string {
  return extensaoDoArquivo(nomeArquivo).toUpperCase();
}

export function comoAnexoPublicado(anexo: DocumentoDoAtoDto): AnexoEmConsulta {
  return {
    chave: anexo.documentoAPublicarId,
    documentoAPublicarId: anexo.documentoAPublicarId,
    nome: anexo.nomeDeExibicao ?? anexo.nomeArquivo,
    arquivo: anexo.nomeArquivo,
    formato: formatoDoArquivo(anexo.nomeArquivo),
  };
}
