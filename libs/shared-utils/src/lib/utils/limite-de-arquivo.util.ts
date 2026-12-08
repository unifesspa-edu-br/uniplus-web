export const TAMANHO_MAXIMO_DE_DOCUMENTO_MB = 20;

export function mensagemDoLimiteDeDocumento(tamanhoMb: number): string {
  const valor = tamanhoMb.toLocaleString('pt-BR', { maximumFractionDigits: 20 });
  return `O tamanho máximo informado (${valor} MB) passa do limite de ${TAMANHO_MAXIMO_DE_DOCUMENTO_MB} MB que o sistema aceita.`;
}
