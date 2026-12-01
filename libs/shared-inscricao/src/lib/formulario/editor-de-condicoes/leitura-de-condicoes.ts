/**
 * A leitura em prosa do que o editor escreve, para quem confere a regra sem abrir o editor: o
 * nome do dado, a comparação como o editor a oferece e o valor pela descrição do cadastro.
 */

import { comparaComLista } from '../formulario-do-candidato/interpretador/predicado';
import { clausulasDe, type CondicaoEmClausula } from './condicoes/condicoes-em-clausulas';
import {
  dadoEscolhivel,
  rotuloDoOperador,
  rotuloDoValor,
  type DadoDoCatalogo,
  type DadoEscolhivel,
} from './condicoes/dados-escolhiveis';
import {
  VALOR_FALSO,
  VALOR_VERDADEIRO,
  type CondicaoDeDado,
  valorEscalarDe,
  valoresDeListaDe,
} from './condicoes/valor-da-condicao';

/** A condição como frase: o dado, a comparação que o editor oferece e o valor escolhido. */
export function descreverCondicao(
  condicao: CondicaoDeDado,
  dado: DadoEscolhivel | undefined,
): string {
  if (dado === undefined) return `${condicao.dado} — fora do catálogo`;

  const operador = rotuloDoOperador(dado, condicao.operador);
  return `${dado.nome} ${operador} ${valorDescrito(condicao, dado)}`;
}

/**
 * Cada alternativa do predicado como uma frase, na ordem: as condições dela ligadas por "e". As
 * alternativas se combinam por OU; a lista vazia é o predicado sem condição.
 */
export function descreverAlternativas(
  condicoes: readonly CondicaoEmClausula[],
  dadosPorCodigo: ReadonlyMap<string, DadoEscolhivel>,
): readonly string[] {
  return clausulasDe(condicoes).map((clausula) =>
    clausula.condicoes
      .map(({ condicao }) => descreverCondicao(condicao, dadosPorCodigo.get(condicao.dado)))
      .join(' e '),
  );
}

/** Todo dado do catálogo pelo código, para ler a regra salva mesmo quando ela cita dado que o editor não oferece. */
export function dadosParaLeitura(
  catalogo: readonly DadoDoCatalogo[],
): ReadonlyMap<string, DadoEscolhivel> {
  const porCodigo = new Map<string, DadoEscolhivel>();
  for (const view of catalogo) {
    const dado = dadoEscolhivel(view);
    if (dado !== null) porCodigo.set(dado.codigo, dado);
  }
  return porCodigo;
}

/** A leitura da regra sem condição: a modalidade vale para todo candidato. */
export const TODOS_OS_CANDIDATOS = 'Todos os candidatos';

/** A leitura da regra com condição quando o catálogo de dados não está à mão para nomeá-las. */
export const QUEM_ATENDE_AS_CONDICOES = 'Quem atende às condições da regra';

/**
 * A regra numa linha: a regra sem condição vale para todos; as alternativas se ligam por "ou".
 * Sem o catálogo, a regra com condição não se lê pelos nomes dos dados, e a linha diz só que ela
 * existe.
 */
export function resumoDaRegra(
  regra: readonly CondicaoEmClausula[],
  dados: ReadonlyMap<string, DadoEscolhivel> | null,
): string {
  if (dados === null && regra.length > 0) return QUEM_ATENDE_AS_CONDICOES;
  const alternativas = descreverAlternativas(regra, dados ?? new Map());
  return alternativas.length === 0 ? TODOS_OS_CANDIDATOS : alternativas.join('; ou ');
}

function valorDescrito(condicao: CondicaoDeDado, dado: DadoEscolhivel): string {
  if (comparaComLista(condicao.operador)) {
    const valores = valoresDeListaDe(condicao);
    return valores.length > 0
      ? valores.map((valor) => rotuloDoValor(dado, valor)).join(', ')
      : '(valor não escolhido)';
  }

  const valor = valorEscalarDe(condicao);
  if (dado.tipoDominio === 'BOOLEANO') {
    if (valor === VALOR_VERDADEIRO) return 'sim';
    if (valor === VALOR_FALSO) return 'não';
  }
  return valor !== '' ? rotuloDoValor(dado, valor) : '(valor não escolhido)';
}
