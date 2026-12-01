import {
  FALSO,
  type Dados,
  formaDe,
  INDETERMINADO,
  NAO_APLICAVEL,
  NAO_INFORMADO,
  RESOLVIDO,
  type Ternario,
  VERDADEIRO,
  comoTernario,
} from './logica';
import type { ValorJson } from './regras-do-formulario';

/** Os operadores de uma condição. DIFERENTE e NENHUM_DE são a negação de IGUAL e ALGUM_DE. */
export const OPERADORES = [
  'IGUAL',
  'DIFERENTE',
  'ALGUM_DE',
  'NENHUM_DE',
  'MAIOR_IGUAL',
  'MENOR_IGUAL',
] as const;
export type Operador = (typeof OPERADORES)[number];

export function ehOperador(token: string): token is Operador {
  return (OPERADORES as readonly string[]).includes(token);
}

/** Se o operador compara contra uma LISTA de valores, e não contra um só. */
export function comparaComLista(operador: string): boolean {
  return operador === 'ALGUM_DE' || operador === 'NENHUM_DE';
}

/** Se a comparação é a negação de outra: DIFERENTE nega IGUAL, e NENHUM_DE nega ALGUM_DE. */
export function ehNegacao(operador: string): boolean {
  return Object.hasOwn(OPERADOR_NEGADO, operador);
}

export interface Condicao {
  readonly dado: string;
  readonly operador: Operador;
  readonly valor: ValorJson;
}

/** Um predicado lido: o OU das cláusulas, cada uma o E das condições. Sem cláusula, é falso. */
export interface Predicado {
  readonly clausulas: readonly (readonly Condicao[])[];
}

export function dadosCitadosPor(predicado: Predicado | null): readonly string[] {
  if (!predicado) return [];
  return [...new Set(predicado.clausulas.flatMap((clausula) => clausula.map((c) => c.dado)))];
}

/** OU de três valores sobre as cláusulas: verdadeiro se alguma é; senão indeterminado se alguma é. */
export function avaliarPredicado(predicado: Predicado, dados: Dados): Ternario {
  let algumaIndeterminada = false;
  for (const clausula of predicado.clausulas) {
    const resultado = avaliarClausula(clausula, dados);
    if (resultado === VERDADEIRO) return VERDADEIRO;
    if (resultado === INDETERMINADO) algumaIndeterminada = true;
  }
  return algumaIndeterminada ? INDETERMINADO : FALSO;
}

/** O predicado opcional: sem condição, vale sempre. */
export function avaliarOuVerdadeiro(predicado: Predicado | null, dados: Dados): Ternario {
  return predicado ? avaliarPredicado(predicado, dados) : VERDADEIRO;
}

/**
 * E de três valores sobre as condições. A condição sobre dado não aplicável é falsa em definitivo: a
 * exigência não se aplica, em vez de ficar pendente esperando um valor que não virá.
 */
function avaliarClausula(clausula: readonly Condicao[], dados: Dados): Ternario {
  let algumaIndeterminada = false;
  for (const condicao of clausula) {
    const resultado = avaliarCondicao(condicao, dados);
    if (resultado === FALSO || resultado === NAO_APLICAVEL) return FALSO;
    if (resultado === INDETERMINADO) algumaIndeterminada = true;
  }
  return algumaIndeterminada ? INDETERMINADO : VERDADEIRO;
}

/**
 * Uma condição isolada. O estado do dado vale para todo operador, inclusive os de negação: a negação
 * inverte um valor, nunca a inaplicabilidade nem a falta de informação. O opcional em branco não
 * satisfaz condição alguma, nem "diferente de X". Valor de forma que o operador não compara fica
 * indeterminado, nunca falso em silêncio.
 */
function avaliarCondicao(condicao: Condicao, dados: Dados): Ternario | typeof NAO_APLICAVEL {
  const dado = dados.get(condicao.dado);
  if (!dado) return INDETERMINADO;
  if (dado.estado === NAO_APLICAVEL) return NAO_APLICAVEL;
  if (dado.estado === NAO_INFORMADO) return FALSO;
  if (dado.estado !== RESOLVIDO || dado.valor === undefined || dado.valor === null)
    return INDETERMINADO;

  return avaliarComNegacao(condicao.operador, dado.valor, condicao.valor);
}

const OPERADOR_NEGADO: Partial<Record<Operador, Operador>> = {
  DIFERENTE: 'IGUAL',
  NENHUM_DE: 'ALGUM_DE',
};

/** A negação inverte o resultado do operador positivo; o indeterminado continua indeterminado. */
function avaliarComNegacao(
  operador: Operador,
  candidato: ValorJson,
  configurado: ValorJson,
): Ternario {
  const positivo = OPERADOR_NEGADO[operador];
  if (positivo === undefined) return avaliarOperador(operador, candidato, configurado);
  const resultado = avaliarOperador(positivo, candidato, configurado);
  if (resultado === INDETERMINADO) return resultado;
  return resultado === VERDADEIRO ? FALSO : VERDADEIRO;
}

/**
 * Os operadores positivos. Sobre o dado de vários valores, IGUAL é pertinência do valor configurado no
 * conjunto, e EM é interseção não vazia com a lista configurada.
 */
function avaliarOperador(
  operador: Operador,
  candidato: ValorJson,
  configurado: ValorJson,
): Ternario {
  return Array.isArray(candidato)
    ? avaliarSobreConjunto(operador, candidato, configurado)
    : avaliarSobreValorUnico(operador, candidato, configurado);
}

function avaliarSobreConjunto(
  operador: Operador,
  candidato: readonly ValorJson[],
  configurado: ValorJson,
): Ternario {
  switch (operador) {
    case 'IGUAL':
      return comoTernario(candidato.some((item) => valoresIguais(item, configurado)));
    case 'ALGUM_DE':
      return comoTernario(temItemEmComum(candidato, configurado as readonly ValorJson[]));
    default:
      return INDETERMINADO;
  }
}

function temItemEmComum(candidato: readonly ValorJson[], lista: readonly ValorJson[]): boolean {
  return lista.some((item) => candidato.some((dele) => valoresIguais(dele, item)));
}

const COMPARACOES_NUMERICAS: Partial<Record<Operador, (comparacao: number) => boolean>> = {
  MAIOR_IGUAL: (comparacao) => comparacao >= 0,
  MENOR_IGUAL: (comparacao) => comparacao <= 0,
};

function avaliarSobreValorUnico(
  operador: Operador,
  candidato: ValorJson,
  configurado: ValorJson,
): Ternario {
  if (operador === 'IGUAL') return compararIgualdade(candidato, configurado);
  if (operador === 'ALGUM_DE')
    return pertenceALista(candidato, configurado as readonly ValorJson[]);
  const satisfaz = COMPARACOES_NUMERICAS[operador];
  if (satisfaz === undefined) return INDETERMINADO;
  return compararNumerico(candidato, configurado, satisfaz);
}

function pertenceALista(candidato: ValorJson, lista: readonly ValorJson[]): Ternario {
  if (typeof candidato !== 'string') return INDETERMINADO;
  return comoTernario(lista.some((item) => valoresIguais(candidato, item)));
}

/** Igualdade de três valores: formas diferentes não se comparam e ficam indeterminadas. */
function compararIgualdade(candidato: ValorJson, configurado: ValorJson): Ternario {
  const forma = formaDe(candidato);
  if (forma !== formaDe(configurado)) return INDETERMINADO;
  return forma === 'texto' || forma === 'numero' || forma === 'booleano'
    ? comoTernario(candidato === configurado)
    : INDETERMINADO;
}

function valoresIguais(candidato: ValorJson, configurado: ValorJson): boolean {
  const forma = formaDe(candidato);
  return (
    forma === formaDe(configurado) &&
    (forma === 'texto' || forma === 'numero' || forma === 'booleano') &&
    candidato === configurado
  );
}

function compararNumerico(
  candidato: ValorJson,
  configurado: ValorJson,
  satisfaz: (comparacao: number) => boolean,
): Ternario {
  if (typeof candidato !== 'number' || typeof configurado !== 'number') return INDETERMINADO;
  return comoTernario(satisfaz(Math.sign(candidato - configurado)));
}
