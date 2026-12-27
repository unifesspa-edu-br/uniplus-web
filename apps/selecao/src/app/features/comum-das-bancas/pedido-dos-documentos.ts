import {
  ResultadoDoDocumentoCodigo,
  type ResultadoDoDocumento,
} from '@uniplus/shared-data/selecao';

import { datasNoPedido } from './datas-do-documento';
import type { DocumentoADecidir } from './documento-a-decidir';
import type { ValoresDosDocumentos } from './formulario-do-documento';

/** A decisão sobre um documento como vai no pedido à API. */
export interface DecisaoNoPedido {
  readonly itemId: string;
  readonly resultado: ResultadoDoDocumento;
  readonly motivoId?: string | null;
  readonly texto?: string | null;
  readonly itensDoEdital?: readonly string[] | null;
  readonly dataDeEmissao?: string | null;
  readonly dataDeVencimento?: string | null;
}

/** Só os documentos decididos, na ordem da lista: é por essa posição que a recusa os aponta. */
export function itensDoPedido(
  documentos: readonly DocumentoADecidir[],
  valores: ValoresDosDocumentos,
): DecisaoNoPedido[] {
  return documentos.flatMap((documento) => itemDoPedido(documento, valores));
}

function itemDoPedido(
  { itemId, datasQuandoAceito }: DocumentoADecidir,
  valores: ValoresDosDocumentos,
): DecisaoNoPedido[] {
  const decisao = valores[itemId];
  if (!decisao?.resultado) return [];
  if (decisao.resultado === ResultadoDoDocumentoCodigo.ACEITO) {
    const aceito = { motivoId: null, texto: null, itensDoEdital: [] };
    const datas = datasNoPedido(datasQuandoAceito, decisao);
    return [{ itemId, resultado: decisao.resultado, ...aceito, ...datas }];
  }
  const { resultado, motivoId, texto, itensDoEdital } = decisao;
  return [{ itemId, resultado, motivoId, texto: texto.trim(), itensDoEdital }];
}
