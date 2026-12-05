/** Os pontos de resolução das fases até a fase indicada, inclusive, na ordem do processo. */
export function pontosConhecidosAteAFase(
  fasesEmOrdem: readonly { readonly codigo: string }[],
  faseCodigo: string,
): ReadonlySet<string> {
  const posicao = fasesEmOrdem.findIndex((fase) => fase.codigo === faseCodigo);
  return new Set(fasesEmOrdem.slice(0, posicao + 1).map((fase) => fase.codigo));
}
