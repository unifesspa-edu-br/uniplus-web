export function lerInteiro(valor: string): number {
  const numero = Number(valor);
  return /^\d+$/.test(valor) && Number.isSafeInteger(numero) ? numero : NaN;
}
