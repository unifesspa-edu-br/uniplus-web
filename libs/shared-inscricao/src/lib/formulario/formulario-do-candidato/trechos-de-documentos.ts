import type { DocumentoNaTela, GrupoDeDocumentos, ItemDeComprovacao } from './regras-de-documentos';

/** Um trecho de um nível da estrutura de regras: documentos seguidos, que formam uma lista, ou um grupo. */
type Trecho =
  | { readonly tipo: 'LISTA'; readonly documentos: readonly DocumentoNaTela[] }
  | { readonly tipo: 'GRUPO'; readonly grupo: GrupoDeDocumentos };

export function agruparDocumentosConsecutivos(
  regras: readonly ItemDeComprovacao[],
): readonly Trecho[] {
  const trechos: Trecho[] = [];
  for (const elemento of regras) {
    if (elemento.forma !== 'DOCUMENTO') trechos.push({ tipo: 'GRUPO', grupo: elemento });
    else acrescentarDocumento(trechos, elemento.documento);
  }
  return trechos;
}

function acrescentarDocumento(trechos: Trecho[], documento: DocumentoNaTela): void {
  const ultimo = trechos.at(-1);
  if (ultimo?.tipo === 'LISTA') {
    trechos[trechos.length - 1] = { tipo: 'LISTA', documentos: [...ultimo.documentos, documento] };
  } else {
    trechos.push({ tipo: 'LISTA', documentos: [documento] });
  }
}
