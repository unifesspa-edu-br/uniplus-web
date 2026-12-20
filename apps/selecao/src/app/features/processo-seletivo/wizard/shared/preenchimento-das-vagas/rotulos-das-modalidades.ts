export function rotulosDasModalidades(
  modalidades: readonly { codigo: string; nome: string }[],
): Record<string, string> {
  return Object.fromEntries(modalidades.map((modalidade) => [modalidade.codigo, modalidade.nome]));
}
