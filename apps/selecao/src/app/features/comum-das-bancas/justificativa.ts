/** O limite da justificativa que acompanha um ato da presidência. */
export const LIMITE_DA_JUSTIFICATIVA = 500;

export const ESCREVA_A_JUSTIFICATIVA = 'Escreva a justificativa.';

/** O texto é medido como é enviado: sem os espaços das pontas. */
export function contadorDoTexto(texto: string, limite = LIMITE_DA_JUSTIFICATIVA): string {
  return `${texto.trim().length} de ${limite.toLocaleString('pt-BR')} caracteres`;
}

/** Vazio quando a justificativa serve. */
export function erroDaJustificativa(texto: string, limite = LIMITE_DA_JUSTIFICATIVA): string {
  const { length } = texto.trim();
  if (length === 0) return ESCREVA_A_JUSTIFICATIVA;
  return length > limite
    ? `A justificativa pode ter no máximo ${limite.toLocaleString('pt-BR')} caracteres.`
    : '';
}

/** A falta do texto só é apontada depois da tentativa de envio; o excesso, na hora. */
export function erroAVistaDaJustificativa(
  texto: string,
  tentouEnviar: boolean,
  limite = LIMITE_DA_JUSTIFICATIVA,
): string {
  const erro = erroDaJustificativa(texto, limite);
  return erro === ESCREVA_A_JUSTIFICATIVA && !tentouEnviar ? '' : erro;
}
