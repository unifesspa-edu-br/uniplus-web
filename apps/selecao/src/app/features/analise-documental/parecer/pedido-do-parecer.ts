import {
  ResultadoDoDocumentoCodigo,
  type ItemDoParecerDto,
  type MarcacaoDoParecerDto,
  type PedidoDeParecerDto,
} from '@uniplus/shared-data/selecao';

import type { DocumentoDoParecer } from './documento-do-parecer';
import type { ValoresDoParecer } from './formulario-do-parecer';
import { PEDIDO_COM_TUDO_ACEITO } from './pontos-a-decidir';
import { todosAceitos } from './situacao-dos-documentos';

export interface DocumentosEConferencia {
  readonly documentos: readonly DocumentoDoParecer[];
  readonly chaves: readonly string[];
  readonly versaoDasMarcacoes?: string;
}

/** A ordem dos documentos e das marcações é a que as recusas apontam por posição. */
export function pedidoDoParecer(
  cadastro: DocumentosEConferencia,
  valores: ValoresDoParecer,
): PedidoDeParecerDto {
  const { versaoDasMarcacoes } = cadastro;
  return {
    ...(versaoDasMarcacoes ? { versaoDasMarcacoes } : {}),
    ...aceiteDoPedido(cadastro, valores),
    itens: cadastro.documentos.flatMap(({ itemId }) => itemDoPedido(itemId, valores)),
    marcacoes: cadastro.chaves.flatMap((chave) => marcacaoDoPedido(chave, valores)),
  };
}

function aceiteDoPedido(cadastro: DocumentosEConferencia, valores: ValoresDoParecer) {
  const aceito = todosAceitos(cadastro.documentos, valores);
  const { motivoFavoravel, textoDoAceite } = PEDIDO_COM_TUDO_ACEITO;
  return {
    motivoFavoravelId: aceito && motivoFavoravel ? valores.motivoFavoravelId || null : null,
    textoDoAceite: aceito && textoDoAceite ? valores.textoDoAceite.trim() || null : null,
  };
}

function itemDoPedido(itemId: string, valores: ValoresDoParecer): ItemDoParecerDto[] {
  const decisao = valores.documentos[itemId];
  if (!decisao?.resultado) return [];
  if (decisao.resultado === ResultadoDoDocumentoCodigo.ACEITO) {
    const aceito = { motivoId: null, texto: null, itensDoEdital: [] };
    return [{ itemId, resultado: decisao.resultado, ...aceito }];
  }
  const { resultado, motivoId, texto, itensDoEdital } = decisao;
  return [{ itemId, resultado, motivoId, texto: texto.trim(), itensDoEdital }];
}

function marcacaoDoPedido(chave: string, valores: ValoresDoParecer): MarcacaoDoParecerDto[] {
  const resposta = valores.conferencia[chave];
  return resposta ? [{ chave, resposta }] : [];
}
