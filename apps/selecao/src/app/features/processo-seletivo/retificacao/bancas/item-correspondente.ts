interface ItemNaLista<T> {
  readonly antes: readonly T[];
  readonly depois: readonly T[];
  readonly posicao: number;
}

/**
 * O item de antes que corresponde ao da posição na lista de depois. A chave vale quando não se repete;
 * sem ela, vale a posição, desde que o item que estava ali não continue em outro lugar da lista.
 */
export function itemCorrespondente<T>(
  { antes, depois, posicao }: ItemNaLista<T>,
  chave: (item: T) => string,
): T | undefined {
  const [anteriores, atuais] = [antes.map(chave), depois.map(chave)];
  if (temRepetida(anteriores) || temRepetida(atuais)) return antes[posicao];
  const mesmo = anteriores.indexOf(atuais[posicao]);
  if (mesmo >= 0) return antes[mesmo];
  return atuais.includes(anteriores[posicao]) ? undefined : antes[posicao];
}

function temRepetida(chaves: readonly string[]): boolean {
  return new Set(chaves).size < chaves.length;
}
