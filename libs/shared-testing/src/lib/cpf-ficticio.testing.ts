/** Gera um número de teste, sem associá-lo a uma pessoa. */
export function gerarCpfFicticio(): string {
  let digitos = Array.from({ length: 9 }, (_, indice) => String((indice * 3 + 1) % 10)).join('');
  for (const tamanho of [9, 10]) {
    const soma = [...digitos].reduce(
      (total, digito, indice) => total + Number(digito) * (tamanho + 1 - indice),
      0,
    );
    const resto = soma % 11;
    digitos += String(resto < 2 ? 0 : 11 - resto);
  }
  return digitos;
}
