import { type CondicaoEmClausula } from '../editor-de-condicoes/condicoes/condicoes-em-clausulas';
import {
  deClausulasDoWire,
  paraClausulasDoWire,
} from '../editor-de-condicoes/condicoes/condicoes-no-wire';
import { problemaDaCondicao } from '../editor-de-condicoes/condicoes/conferencia-da-condicao';
import { type DadoEscolhivel } from '../editor-de-condicoes/condicoes/dados-escolhiveis';
import type { PredicadoNoWire } from './modelo/tipos';

/** O predicado na forma da API; sem condição, nulo — é como a API diz "sempre". */
export function paraPredicado(condicoes: readonly CondicaoEmClausula[]): PredicadoNoWire {
  const clausulas = paraClausulasDoWire(condicoes);
  return clausulas.length === 0 ? null : clausulas;
}

/**
 * Mantém as condições em edição enquanto elas são o predicado recebido; recopia quando o
 * predicado mudou por fora — outro item, a recarga do servidor.
 */
export function recopiarSeMudouPorFora(
  predicado: PredicadoNoWire,
  anterior: { readonly value: readonly CondicaoEmClausula[] } | undefined,
): readonly CondicaoEmClausula[] {
  if (
    anterior !== undefined &&
    JSON.stringify(paraPredicado(anterior.value)) === JSON.stringify(predicado)
  ) {
    return anterior.value;
  }
  return deClausulasDoWire(predicado);
}

/** O problema de cada condição em edição, pela posição dela — a forma que o editor de condições mostra. */
export function problemasDasCondicoes(
  condicoes: readonly CondicaoEmClausula[],
  dados: readonly DadoEscolhivel[],
): Readonly<Record<number, string | undefined>> {
  const porCodigo = new Map(dados.map((dado) => [dado.codigo, dado]));
  const problemas: Record<number, string | undefined> = {};
  condicoes.forEach((condicao, indice) => {
    problemas[indice] = problemaDaCondicao(condicao, porCodigo) ?? undefined;
  });
  return problemas;
}
