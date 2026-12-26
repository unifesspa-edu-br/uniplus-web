import { temObrigatorioExigido } from './documentos-que-faltam';
import {
  documentosDosItens,
  type GrupoDeDocumentos,
  type ItemDeComprovacao,
} from './regras-de-documentos';
import { ehEscolha } from './textos-das-regras-de-documentos';

/** O item é uma das opções de uma escolha, ou compõe uma delas junto com outros. */
export type LugarNaEscolha = 'OPCAO' | 'PARTE_DE_OPCAO';

/**
 * Numa escolha, o obrigatório é o conjunto, e não cada documento dele: leva a obrigatoriedade à
 * escolha mais externa e diz, em cada item de dentro, o lugar dele. Fora de escolha, nada muda.
 *
 * @param lugar o que os itens são na escolha que os contém; sem ele, estão fora de escolha.
 */
export function comLugarNaEscolha(
  regras: readonly ItemDeComprovacao[],
  lugar?: LugarNaEscolha,
): readonly ItemDeComprovacao[] {
  return regras.map((item) => comLugar(item, lugar));
}

function comLugar(item: ItemDeComprovacao, lugar: LugarNaEscolha | undefined): ItemDeComprovacao {
  if (item.forma !== 'DOCUMENTO') {
    return ehEscolha(item) ? escolhaComLugar(item, lugar) : conjuntoComLugar(item, lugar);
  }
  if (lugar === undefined) return item;
  return { ...item, documento: { ...item.documento, lugarNaEscolha: lugar } };
}

function escolhaComLugar(
  escolha: GrupoDeDocumentos,
  lugar: LugarNaEscolha | undefined,
): GrupoDeDocumentos {
  const itens = comLugarNaEscolha(escolha.itens, 'OPCAO');
  if (lugar !== undefined) return { ...escolha, lugarNaEscolha: lugar, itens };
  return { ...escolha, obrigatorio: escolhaObrigatoria(escolha), itens };
}

/** O conjunto pedido inteiro, dentro de uma escolha, é ele a opção; fora dela, não muda nada. */
function conjuntoComLugar(
  conjunto: GrupoDeDocumentos,
  lugar: LugarNaEscolha | undefined,
): GrupoDeDocumentos {
  if (lugar === undefined) return { ...conjunto, itens: comLugarNaEscolha(conjunto.itens) };
  const itens = comLugarNaEscolha(conjunto.itens, 'PARTE_DE_OPCAO');
  return { ...conjunto, lugarNaEscolha: lugar, itens };
}

/**
 * A mesma conta do aviso de mudança na lista, para os dois não se contradizerem. Enquanto nada da
 * escolha é pedido, o título segue os documentos que ela pode vir a pedir.
 */
function escolhaObrigatoria(escolha: GrupoDeDocumentos): boolean {
  const documentos = documentosDosItens(escolha.itens);
  return documentos.some((d) => d.exigidas.length > 0)
    ? temObrigatorioExigido(escolha)
    : documentos.some((d) => d.obrigatorio);
}
