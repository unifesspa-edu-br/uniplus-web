/**
 * O que dizer de uma vez, para um aviso não apagar o outro na mesma região: os que mudaram desde a
 * última vez, sem o que outro deles já diz.
 */
export function avisosADizer(
  atuais: readonly (string | null)[],
  anteriores: readonly (string | null)[],
): string {
  const novos = atuais.flatMap((t, i) => (t !== null && t !== anteriores[i] ? [t] : []));
  return novos.filter((t) => !novos.some((outro) => outro !== t && outro.includes(t))).join(' ');
}
