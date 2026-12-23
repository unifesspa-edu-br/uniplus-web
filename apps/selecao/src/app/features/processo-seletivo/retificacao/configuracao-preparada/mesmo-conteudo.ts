import { temOrdem } from './listas-com-ordem';

/**
 * Compara um item publicado com o do arquivo sem contar o que a API ajusta ao gravar: ela omite o
 * campo vazio e o valor padrão, e devolve em outra ordem as listas em que a posição não tem efeito.
 * O caminho diz onde o item fica no documento, sem as posições: por ele se sabe quais listas são essas.
 */
export function mesmoConteudo(publicado: unknown, doArquivo: unknown, caminho: string): boolean {
  return conteudoComparavel(publicado, caminho) === conteudoComparavel(doArquivo, caminho);
}

/** O texto que dois itens de mesmo conteúdo têm em comum. */
export function conteudoComparavel(valor: unknown, caminho: string): string {
  const conteudo = comparavel(valor, caminho);
  return semConteudo(conteudo) ? '' : JSON.stringify(conteudo);
}

function comparavel(valor: unknown, caminho: string): unknown {
  if (Array.isArray(valor)) {
    const itens = valor.map((item) => comparavel(item, caminho));
    return temOrdem(caminho) ? itens : emOrdemFixa(itens);
  }
  if (valor === null || typeof valor !== 'object') return valor;
  return Object.fromEntries(
    Object.entries(valor)
      .map(([campo, conteudo]) => [campo, comparavel(conteudo, `${caminho}.${campo}`)] as const)
      .filter(([, conteudo]) => !semConteudo(conteudo))
      .sort(([primeiro], [segundo]) => primeiro.localeCompare(segundo)),
  );
}

function emOrdemFixa(itens: readonly unknown[]): readonly unknown[] {
  return [...itens].sort((primeiro, segundo) =>
    JSON.stringify(primeiro).localeCompare(JSON.stringify(segundo)),
  );
}

function semConteudo(valor: unknown): boolean {
  if (valor === null || valor === undefined || valor === false) return true;
  return typeof valor === 'object' && Object.keys(valor).length === 0;
}
