/** Uma leitura que diz se falhou e que pode ser pedida de novo. */
export interface LeituraRepetivel {
  readonly erro: () => string | null;
  recarregar(): void;
}

/** As leituras que mostram erro, inclusive a lista que chegou vazia. */
export function queFalharam<T extends Pick<LeituraRepetivel, 'erro'>>(leituras: readonly T[]): T[] {
  return leituras.filter((leitura) => leitura.erro() !== null);
}

/** Pede de novo só as leituras que mostram erro. */
export function recarregarAsQueFalharam(leituras: readonly LeituraRepetivel[]): void {
  queFalharam(leituras).forEach((leitura) => leitura.recarregar());
}
