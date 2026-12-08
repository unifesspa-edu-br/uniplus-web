export function comPontoFinal(texto: string): string {
  const frase = texto.trim();
  return /[.!?…]$/u.test(frase) ? frase : `${frase}.`;
}
