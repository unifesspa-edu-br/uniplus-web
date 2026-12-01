export function nomeDoDado(nomes: ReadonlyMap<string, string>, dado: string): string {
  return nomes.get(dado) ?? dado;
}
