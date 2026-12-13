export function numeroDoPrazo(valor: string): number | undefined {
  const texto = valor.replace(',', '.');
  return /^-?\d+(\.\d{1,4})?$/.test(texto) && Number.isFinite(Number(texto))
    ? Number(texto)
    : undefined;
}
