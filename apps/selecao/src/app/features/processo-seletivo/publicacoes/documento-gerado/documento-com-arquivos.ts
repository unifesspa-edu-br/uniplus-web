import {
  SituacaoDoDocumentoDoResultadoCodigo,
  type DocumentoDoResultadoDto,
} from '@uniplus/shared-data/selecao';

/** Só o documento pronto e atual tem arquivos a oferecer: o que ficou para trás não se assina. */
export function documentoComArquivos(
  documento: DocumentoDoResultadoDto | null,
  desatualizado: boolean,
): DocumentoDoResultadoDto | null {
  if (documento?.situacao.codigo !== SituacaoDoDocumentoDoResultadoCodigo.PRONTO) return null;
  return !desatualizado && documento.arquivos.length > 0 ? documento : null;
}
