import { QUANTIDADE_MINIMA_DE_ITENS } from './documentos-avaliados';
import type { DocumentoNaTela, ExigenciaPedida, ItemDeComprovacao } from './regras-de-documentos';

/** Como está o que se pede de uma pessoa; `EM_VERIFICACAO` é o enviado que espera o resultado. */
export type SituacaoDaExigida = 'CUMPRIDO' | 'EM_VERIFICACAO' | 'PENDENTE';

/**
 * Como está um documento ou um grupo deles: além do que vale para uma exigência, o que uma resposta
 * ainda não dada decide e o grupo cujos itens já não alcançam o mínimo.
 */
export type SituacaoDoItem = SituacaoDaExigida | 'SEM_DECISAO' | 'SEM_POSSIBILIDADE';

export type SituacaoDeCadaExigida = (
  exigida: ExigenciaPedida,
  documento: DocumentoNaTela,
) => SituacaoDaExigida;

/** Onde todos são pedidos, o primeiro que houver, nesta ordem, diz como o conjunto está. */
const PRECEDENCIA: readonly SituacaoDoItem[] = [
  'SEM_POSSIBILIDADE',
  'PENDENTE',
  'EM_VERIFICACAO',
  'SEM_DECISAO',
];

/** A conta da API: o documento que junta pessoas e o grupo "todos" pedem cada um dos seus. */
export function situacaoDoItem(
  item: ItemDeComprovacao,
  daExigida: SituacaoDeCadaExigida,
): SituacaoDoItem {
  if (item.forma === 'DOCUMENTO') return situacaoDoDocumento(item.documento, daExigida);
  const itens = item.itens.map((i) => situacaoDoItem(i, daExigida));
  return item.forma === QUANTIDADE_MINIMA_DE_ITENS
    ? situacaoDaEscolha(itens, item.minimo)
    : situacaoDeTodos(itens);
}

function situacaoDoDocumento(
  documento: DocumentoNaTela,
  daExigida: SituacaoDeCadaExigida,
): SituacaoDoItem {
  const dasPessoas = documento.exigidas.map((exigida) => daExigida(exigida, documento));
  return situacaoDeTodos(documento.semDecisao ? [...dasPessoas, 'SEM_DECISAO'] : dasPessoas);
}

function situacaoDeTodos(itens: readonly SituacaoDoItem[]): SituacaoDoItem {
  return PRECEDENCIA.find((situacao) => itens.includes(situacao)) ?? 'CUMPRIDO';
}

function situacaoDaEscolha(itens: readonly SituacaoDoItem[], minimo: number): SituacaoDoItem {
  const quantos = (...situacoes: readonly SituacaoDoItem[]): number =>
    itens.filter((situacao) => situacoes.includes(situacao)).length;
  if (quantos('CUMPRIDO') >= minimo) return 'CUMPRIDO';
  if (itens.length - quantos('SEM_POSSIBILIDADE') < minimo) return 'SEM_POSSIBILIDADE';
  if (itens.includes('SEM_DECISAO')) return 'SEM_DECISAO';
  return quantos('CUMPRIDO', 'EM_VERIFICACAO') >= minimo ? 'EM_VERIFICACAO' : 'PENDENTE';
}

/**
 * Se a exigência está atendida, dado o conjunto das exigências que a avaliação deu por satisfeitas. Num
 * grupo "um ou outro", a exigência está atendida quando o grupo está: bastam as alternativas que o
 * `minimo` pede, e cada alternativa que junta documentos pede todos eles.
 */
export function exigenciaAtendida(
  chave: string,
  regras: readonly ItemDeComprovacao[],
  atendidas: ReadonlySet<string>,
): boolean {
  const grupos = gruposQueContem(chave, regras);
  // Exigência que as respostas atuais já não pedem está fora da recusa antiga.
  if (grupos === null) return true;
  const daExigida: SituacaoDeCadaExigida = (e) =>
    atendidas.has(e.chave) ? 'CUMPRIDO' : 'PENDENTE';
  return (
    atendidas.has(chave) || grupos.some((grupo) => situacaoDoItem(grupo, daExigida) === 'CUMPRIDO')
  );
}

/**
 * Os grupos "um ou outro" que contêm a exigência, do mais interno ao mais externo; nulo quando a
 * estrutura de regras atual não a pede mais.
 */
function gruposQueContem(
  chave: string,
  elementos: readonly ItemDeComprovacao[],
): readonly ItemDeComprovacao[] | null {
  for (const elemento of elementos) {
    if (elemento.forma === 'DOCUMENTO') {
      if (elemento.documento.exigidas.some((e) => e.chave === chave)) return [];
      continue;
    }
    const dentro = gruposQueContem(chave, elemento.itens);
    if (dentro)
      return elemento.forma === QUANTIDADE_MINIMA_DE_ITENS ? [...dentro, elemento] : dentro;
  }
  return null;
}
