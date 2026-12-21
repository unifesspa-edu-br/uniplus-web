export function confirmarNaPrimeiraCausa(confirmacao: string, causas: string[]): string[] {
  const [primeira, ...demais] = causas;
  return primeira === undefined ? [confirmacao] : [`${confirmacao} ${primeira}`, ...demais];
}
