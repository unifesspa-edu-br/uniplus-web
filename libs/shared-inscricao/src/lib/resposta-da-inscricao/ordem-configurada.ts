interface ComOrdem {
  readonly ordem: number;
}

/** Perguntas e grupos têm uma numeração só. No empate, a pergunta vem antes do grupo. */
export function naOrdemConfigurada<P extends ComOrdem, G extends ComOrdem>(
  perguntas: readonly P[],
  grupos: readonly G[],
): (P | G)[] {
  return [...perguntas, ...grupos].sort((a, b) => a.ordem - b.ordem);
}
