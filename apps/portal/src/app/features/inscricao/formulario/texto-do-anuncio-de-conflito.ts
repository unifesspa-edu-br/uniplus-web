export function textoDoAnuncioDeConflito(
  texto: string,
  resultado: { naoReaplicadas: readonly unknown[]; divergentes: readonly unknown[] } | null,
): string {
  const total = resultado ? resultado.naoReaplicadas.length + resultado.divergentes.length : 0;
  return total ? `${texto} Confira a lista de ${total} ${total === 1 ? 'item' : 'itens'}.` : texto;
}
