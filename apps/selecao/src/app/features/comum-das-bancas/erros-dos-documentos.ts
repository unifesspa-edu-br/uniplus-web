import { ResultadoDoDocumentoCodigo } from '@uniplus/shared-data/selecao';

import { datasQueFaltam, type CampoDeData } from './datas-do-documento';
import type { DocumentoADecidir } from './documento-a-decidir';
import type { ValoresDoDocumento, ValoresDosDocumentos } from './formulario-do-documento';
import { erroDoMotivo, erroDoTexto, erroDosItens, preenchidos } from './regras-do-parecer';

export type CampoDoDocumento =
  | 'geral'
  | 'resultado'
  | 'motivoId'
  | 'texto'
  | 'itensDoEdital'
  | CampoDeData;

export type ErrosDoDocumento = Readonly<Partial<Record<CampoDoDocumento, string>>>;
export type ErrosDosDocumentos = Readonly<Partial<Record<string, ErrosDoDocumento>>>;

export interface ReferenciasDasDecisoes {
  readonly motivosDesfavoraveis: ReadonlySet<string>;
  /** Documentos com item do edital digitado e recusado, ainda no campo. */
  readonly comItemRecusado: ReadonlySet<string>;
}

export function errosDosDocumentos(
  documentos: readonly DocumentoADecidir[],
  valores: ValoresDosDocumentos,
  referencias: ReferenciasDasDecisoes,
): ErrosDosDocumentos {
  const pares = documentos.map((documento) => {
    const decisao = valores[documento.itemId];
    return [documento.itemId, errosDoDocumento(documento, decisao, referencias)] as const;
  });
  return Object.fromEntries(pares.filter(([, erros]) => Object.keys(erros).length > 0));
}

/** Em cada campo, a recusa da API vence o que a tela conferiu. */
export function juntarErrosDosDocumentos(
  daTela: ErrosDosDocumentos,
  daApi: ErrosDosDocumentos,
): ErrosDosDocumentos {
  const documentos = { ...daTela };
  for (const [id, erros] of Object.entries(daApi)) {
    documentos[id] = { ...documentos[id], ...erros };
  }
  return documentos;
}

function errosDoDocumento(
  { itemId, datasQuandoAceito }: DocumentoADecidir,
  valores: ValoresDoDocumento | undefined,
  referencias: ReferenciasDasDecisoes,
): ErrosDoDocumento {
  if (!valores?.resultado) return { resultado: 'Decida se o documento é aceito ou não aceito.' };
  if (valores.resultado === ResultadoDoDocumentoCodigo.ACEITO) {
    return datasQueFaltam(datasQuandoAceito, valores);
  }
  return errosDoNaoAceito(itemId, valores, referencias);
}

function errosDoNaoAceito(
  itemId: string,
  valores: ValoresDoDocumento,
  { motivosDesfavoraveis, comItemRecusado }: ReferenciasDasDecisoes,
): ErrosDoDocumento {
  return preenchidos<Exclude<CampoDoDocumento, 'geral' | 'resultado' | CampoDeData>>({
    motivoId: erroDoMotivo(valores.motivoId, motivosDesfavoraveis),
    texto: erroDoTexto(valores.texto, 'Escreva o texto.'),
    itensDoEdital: erroDosItens(comItemRecusado.has(itemId)),
  });
}
