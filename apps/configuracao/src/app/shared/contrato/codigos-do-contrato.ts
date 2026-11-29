import { OperadorCodigo, TipoDeCampoCodigo } from '@uniplus/shared-data/configuracao';
import { codigoExigidoDoContrato } from '@uniplus/shared-data/utils';
import {
  deClausulasDoWire,
  predicadoComOperadores,
  type CondicaoEmClausula,
  type ClausulasNoWire,
} from '@uniplus/shared-inscricao/formulario';

/** Um valor de enumeração como a API o devolve: o código que a tela guarda e o rótulo que ela mostra. */
export interface CodigoERotulo<C extends string = string> {
  readonly codigo: C;
  readonly rotulo: string;
}

/** O código de uma enumeração da resposta, que é o que a tela guarda e devolve no pedido. */
export function codigoDaResposta(valor: CodigoERotulo): string {
  return valor.codigo;
}

/**
 * O operador do pedido no membro do enum do contrato. O operador vem da lista que o editor
 * oferece: vazio é escolha que falta; um código fora do contrato é defeito do código.
 */
export function operadorDoPedido(codigo: string): OperadorCodigo {
  return escolhaExigida(OperadorCodigo, codigo, 'o operador de uma condição');
}

/** O tipo de campo do pedido no membro do enum do contrato (mesma regra do operador). */
export function tipoDeCampoDoPedido(codigo: string): TipoDeCampoCodigo {
  return escolhaExigida(TipoDeCampoCodigo, codigo, 'o tipo de um campo');
}

/** As condições de um predicado da resposta, cada operador reduzido ao código que a tela guarda. */
export function condicoesDaResposta(
  clausulas: ClausulasNoWire<CodigoERotulo> | null | undefined,
): readonly CondicaoEmClausula[] {
  return deClausulasDoWire(predicadoComOperadores(clausulas, codigoDaResposta));
}

/** O predicado do pedido, cada operador no membro do enum do contrato. */
export function predicadoDoPedido(clausulas: ClausulasNoWire): ClausulasNoWire<OperadorCodigo> {
  return predicadoComOperadores(clausulas, operadorDoPedido);
}

/** A escolha obrigatória que a pessoa ainda não fez num campo do conteúdo do modelo. */
export class EscolhaFaltando extends Error {
  constructor(readonly oQue: string) {
    super(`Falta escolher ${oQue}.`);
    this.name = 'EscolhaFaltando';
  }
}

/**
 * O membro do enum do contrato para o texto escolhido na tela. Texto vazio ou ausente é escolha que
 * falta e interrompe a montagem do pedido; texto fora do contrato é defeito do código.
 */
export function escolhaExigida<E extends Record<string, string>>(
  contrato: E,
  valor: string | null | undefined,
  oQue: string,
): E[keyof E] {
  if (valor === null || valor === undefined || valor === '') throw new EscolhaFaltando(oQue);
  return codigoExigidoDoContrato(contrato, valor, oQue);
}
