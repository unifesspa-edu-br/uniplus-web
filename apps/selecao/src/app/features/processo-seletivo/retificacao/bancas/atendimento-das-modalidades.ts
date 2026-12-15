export type AtendimentoDasModalidades = 'todas' | 'algumas' | 'nenhuma';

export function atendimentoDasModalidades(
  declaradas: readonly string[] | null | undefined,
): AtendimentoDasModalidades {
  if (declaradas == null) return 'todas';
  return declaradas.length === 0 ? 'nenhuma' : 'algumas';
}
