export function normalizarLinhasDoQuadro(
  linhas: readonly { readonly modalidadeCodigo: string; readonly destinos?: readonly string[] }[],
): { modalidadeCodigo: string; destinos: readonly string[] }[] {
  return linhas.map(({ modalidadeCodigo, destinos }) => ({
    modalidadeCodigo,
    destinos: destinos ?? [],
  }));
}
