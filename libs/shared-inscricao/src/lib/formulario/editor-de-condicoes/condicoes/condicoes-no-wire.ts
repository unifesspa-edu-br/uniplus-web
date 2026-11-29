import { CondicaoEmClausula, numerosDeClausula } from './condicoes-em-clausulas';
import { interpretar } from './valor-da-condicao';

/**
 * Uma condição na forma em que a API a recebe e a devolve: o valor é o JSON já interpretado
 * (`true`, `18`, `"PRETA"`, `["AC", "LB_PPI"]`), e não texto.
 */
export interface CondicaoNoWire<O = string> {
  readonly fato: string;
  readonly operador: O;
  readonly valor: unknown;
}

/** As cláusulas de um predicado: valem por OU, e as condições de cada uma por E. */
export type ClausulasNoWire<O = string> = readonly (readonly CondicaoNoWire<O>[])[];

/**
 * O operador como a API o devolve na resposta (`{ codigo, rotulo }`) ou como o recebe no pedido
 * (só o código).
 */
export type OperadorNaResposta = string | { readonly codigo: string };

/** O código do operador, venha ele da resposta ou do pedido. */
export function codigoDoOperador(operador: OperadorNaResposta): string {
  return typeof operador === 'string' ? operador : operador.codigo;
}

/**
 * O predicado que a API devolveu, na forma do pedido: cada operador vira só o código. O que não
 * existe segue não existindo.
 */
export function clausulasDaResposta(
  clausulas: ClausulasNoWire<OperadorNaResposta> | null | undefined,
): ClausulasNoWire | null {
  return clausulas === null || clausulas === undefined
    ? null
    : predicadoComOperadores(clausulas, codigoDoOperador);
}

/**
 * O predicado na forma aninhada da API — cláusulas combinadas por OU, cada uma com as condições
 * combinadas por E — para a lista que o editor edita, com o número da cláusula em cada condição.
 * Nulo ou vazio é predicado sem condição. Aceita o operador da resposta, só o código ou o objeto.
 */
export function deClausulasDoWire(
  clausulas: ClausulasNoWire<OperadorNaResposta> | null | undefined,
): readonly CondicaoEmClausula[] {
  return (clausulas ?? []).flatMap((condicoes, indice) =>
    condicoes.map((condicao) => ({
      clausula: indice + 1,
      fato: condicao.fato,
      operador: codigoDoOperador(condicao.operador),
      valor: JSON.stringify(condicao.valor),
    })),
  );
}

/**
 * A lista do editor de volta à forma aninhada da API, uma cláusula por número, na ordem. O valor
 * que não é JSON segue como texto — é como o servidor o recebe, e a conferência da tela já o
 * cobrou antes de gravar.
 */
export function paraClausulasDoWire(condicoes: readonly CondicaoEmClausula[]): CondicaoNoWire[][] {
  return numerosDeClausula(condicoes)
    .map((numero) =>
      condicoes
        .filter((condicao) => condicao.clausula === numero)
        .map((condicao) => ({
          fato: condicao.fato,
          operador: condicao.operador,
          valor: interpretar(condicao.valor) ?? condicao.valor,
        })),
    )
    .filter((clausula) => clausula.length > 0);
}

/**
 * O mesmo predicado com o operador de cada condição trocado pelo que o tradutor devolve para o
 * código dele. O operador de entrada é texto, ou o tipo que a chamada declarar em `E`. A ordem das
 * cláusulas e das condições, o fato e o valor seguem como estão; o predicado ausente (`null` ou
 * `undefined`) continua ausente.
 */
export function predicadoComOperadores<O, E = string>(
  clausulas: ClausulasNoWire<E>,
  operador: (codigo: E) => O,
): ClausulasNoWire<O>;
export function predicadoComOperadores<O, E = string>(
  clausulas: ClausulasNoWire<E> | null,
  operador: (codigo: E) => O,
): ClausulasNoWire<O> | null;
export function predicadoComOperadores<O, E = string>(
  clausulas: ClausulasNoWire<E> | null | undefined,
  operador: (codigo: E) => O,
): ClausulasNoWire<O> | null | undefined;
export function predicadoComOperadores<O, E = string>(
  clausulas: ClausulasNoWire<E> | null | undefined,
  operador: (codigo: E) => O,
): ClausulasNoWire<O> | null | undefined {
  if (clausulas === null || clausulas === undefined) return clausulas;
  return clausulas.map((clausula) =>
    clausula.map((condicao) => ({ ...condicao, operador: operador(condicao.operador) })),
  );
}
