/**
 * Compara um item publicado com o do arquivo sem contar o que a API ajusta ao gravar: ela omite o
 * campo vazio e o valor padrão, e devolve em outra ordem as listas de itens sem código.
 */
export function mesmoConteudo(publicado: unknown, doArquivo: unknown): boolean {
  return JSON.stringify(comparavel(publicado)) === JSON.stringify(comparavel(doArquivo));
}

function comparavel(valor: unknown): unknown {
  if (Array.isArray(valor)) return listaComparavel(valor.map(comparavel));
  if (valor === null || typeof valor !== 'object') return valor;
  return Object.fromEntries(
    Object.entries(valor)
      .map(([campo, conteudo]) => [campo, comparavel(conteudo)] as const)
      .filter(([, conteudo]) => !vazio(conteudo))
      .sort(([primeiro], [segundo]) => primeiro.localeCompare(segundo)),
  );
}

function listaComparavel(itens: readonly unknown[]): readonly unknown[] {
  if (itens.some(temCodigo)) return itens;
  return [...itens].sort((primeiro, segundo) =>
    JSON.stringify(primeiro).localeCompare(JSON.stringify(segundo)),
  );
}

function temCodigo(item: unknown): boolean {
  return item !== null && typeof item === 'object' && ('codigo' in item || 'chave' in item);
}

function vazio(valor: unknown): boolean {
  if (valor === null || valor === undefined || valor === false) return true;
  return typeof valor === 'object' && Object.keys(valor).length === 0;
}
