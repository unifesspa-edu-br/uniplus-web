/** A justificativa que acompanha um ato da presidência, medida como é enviada: sem os espaços das pontas. */
export const LIMITE_DA_JUSTIFICATIVA = 500;

export const ESCREVA_A_JUSTIFICATIVA = 'Escreva a justificativa.';

export function contadorDaJustificativa(texto: string): string {
  return `${texto.trim().length} de ${LIMITE_DA_JUSTIFICATIVA} caracteres`;
}

/** Vazio quando a justificativa serve. */
export function erroDaJustificativa(texto: string): string {
  const { length } = texto.trim();
  if (length === 0) return ESCREVA_A_JUSTIFICATIVA;
  return length > LIMITE_DA_JUSTIFICATIVA
    ? `A justificativa pode ter no máximo ${LIMITE_DA_JUSTIFICATIVA} caracteres.`
    : '';
}
