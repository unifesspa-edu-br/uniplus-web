import {
  ResultadoDoDocumentoCodigo,
  type ItemDoParecerDto,
  type MarcacaoDaConferenciaRequest,
  type PedidoDeParecerDto,
} from '@uniplus/shared-data/selecao';

import { datasNoPedido } from '../cadastro/datas-do-documento';
import type { DocumentoDoParecer } from './documento-do-parecer';
import type { ValoresDoParecer } from './formulario-do-parecer';

export interface DocumentosEConferencia {
  readonly documentos: readonly DocumentoDoParecer[];
  readonly chaves: readonly string[];
  /** Se o parecer leva o motivo e o texto do aceite. */
  readonly comAceite: boolean;
}

/** A ordem dos documentos e das marcações é a que as recusas apontam por posição. */
export function pedidoDoParecer(
  cadastro: DocumentosEConferencia,
  valores: ValoresDoParecer,
): PedidoDeParecerDto {
  return {
    ...aceiteDoPedido(cadastro, valores),
    itens: cadastro.documentos.flatMap((documento) => itemDoPedido(documento, valores)),
    marcacoes: cadastro.chaves.flatMap((chave) => marcacaoDoPedido(chave, valores)),
  };
}

function aceiteDoPedido(cadastro: DocumentosEConferencia, valores: ValoresDoParecer) {
  return {
    motivoFavoravelId: (cadastro.comAceite && valores.motivoFavoravelId) || null,
    textoDoAceite: (cadastro.comAceite && valores.textoDoAceite.trim()) || null,
  };
}

function itemDoPedido(
  { itemId, datasQuandoAceito }: DocumentoDoParecer,
  valores: ValoresDoParecer,
): ItemDoParecerDto[] {
  const decisao = valores.documentos[itemId];
  if (!decisao?.resultado) return [];
  if (decisao.resultado === ResultadoDoDocumentoCodigo.ACEITO) {
    const aceito = { motivoId: null, texto: null, itensDoEdital: [] };
    const datas = datasNoPedido(datasQuandoAceito, decisao);
    return [{ itemId, resultado: decisao.resultado, ...aceito, ...datas }];
  }
  const { resultado, motivoId, texto, itensDoEdital } = decisao;
  return [{ itemId, resultado, motivoId, texto: texto.trim(), itensDoEdital }];
}

function marcacaoDoPedido(
  chave: string,
  valores: ValoresDoParecer,
): MarcacaoDaConferenciaRequest[] {
  const resposta = valores.conferencia[chave];
  return resposta ? [{ chave, resposta }] : [];
}
