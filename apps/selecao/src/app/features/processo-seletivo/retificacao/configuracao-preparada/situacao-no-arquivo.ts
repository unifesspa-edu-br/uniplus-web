import type {
  DocumentoDaConfiguracaoBanca,
  DocumentoDaConfiguracaoExigencia,
  DocumentoDaConfiguracaoReferenciaDeRegra,
} from '@uniplus/shared-data/selecao';

/** O que se escreve abaixo de um item, com a lista do que ele reúne quando há o que listar. */
export interface DetalheNoArquivo {
  readonly texto: string;
  readonly itens?: readonly string[];
}

export interface SituacaoNoArquivo {
  readonly nome: string;
  readonly itens: readonly string[];
  /** Na mesma ordem dos itens. */
  readonly detalhes?: readonly (readonly DetalheNoArquivo[])[];
  /** Passa do número de linhas quando uma linha reúne várias bancas. */
  readonly total: number;
}

export interface GrupoDeMudancas {
  readonly nome: string;
  /** Diz para que serve o que o grupo lista, quando os nomes não bastam. */
  readonly explicacao?: string;
  readonly situacoes: readonly SituacaoNoArquivo[];
}

/** Os nomes que não estão no documento e vêm dos cadastros. */
export interface NomesDosCadastros {
  readonly exigencia: (exigencia: DocumentoDaConfiguracaoExigencia) => string;
  readonly banca: (banca: DocumentoDaConfiguracaoBanca | undefined) => string;
  readonly regra: (regra: DocumentoDaConfiguracaoReferenciaDeRegra) => string;
  readonly unidade: (codigo: string) => string;
  /** Os nomes das modalidades e das opções das bancas, pelo código. */
  readonly rotulos: ReadonlyMap<string, string>;
}

export interface Comparacao<T> {
  readonly antes: readonly T[];
  readonly depois: readonly T[];
  readonly chave: (item: T) => string;
}

export interface ItemComDetalhes {
  readonly nome: string;
  readonly detalhes: readonly DetalheNoArquivo[];
}

export function situacao(nome: string, itens: readonly string[]): SituacaoNoArquivo {
  return { nome, itens, total: itens.length };
}

export function situacaoComDetalhes(
  nome: string,
  itens: readonly ItemComDetalhes[],
): SituacaoNoArquivo {
  return {
    ...situacao(
      nome,
      itens.map((item) => item.nome),
    ),
    detalhes: itens.map(({ detalhes }) => detalhes),
  };
}

export function novos<T>({ antes, depois, chave }: Comparacao<T>): T[] {
  const existentes = new Set(antes.map(chave));
  return depois.filter((item) => !existentes.has(chave(item)));
}

export function retirados<T>({ antes, depois, chave }: Comparacao<T>): T[] {
  return novos({ antes: depois, depois: antes, chave });
}

export function comInicialMaiuscula(texto: string): string {
  return texto.charAt(0).toLocaleUpperCase('pt-BR') + texto.slice(1);
}
