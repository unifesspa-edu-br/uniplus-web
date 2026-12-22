export function normalizarLinhasDoQuadro(
  linhas: readonly {
    readonly modalidadeCodigo: string | null;
    readonly destinos?: readonly string[] | null;
  }[],
): { modalidadeCodigo: string; destinos: readonly string[] }[] {
  return linhas.map(({ modalidadeCodigo, destinos }) => ({
    modalidadeCodigo: modalidadeCodigo ?? '',
    destinos: destinos ?? [],
  }));
}
