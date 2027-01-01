/** Uma leitura que diz se falhou e que pode ser pedida de novo. */
export interface LeituraRepetivel {
  readonly erro: () => string | null;
  recarregar(): void;
}

/** Pede de novo só as leituras que mostram erro, inclusive a lista que chegou vazia. */
export function recarregarAsQueFalharam(leituras: readonly LeituraRepetivel[]): void {
  leituras.filter((leitura) => leitura.erro() !== null).forEach((leitura) => leitura.recarregar());
}
