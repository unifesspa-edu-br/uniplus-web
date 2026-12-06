const BYTES_POR_KB = 1024;
const BYTES_POR_MB = BYTES_POR_KB * 1024;

/** Tamanho legível em pt-BR (B, KB com uma casa, MB com uma casa); sem número, "tamanho indisponível". */
export function formatarTamanhoDeArquivo(bytes: number | null): string {
  return tamanhoFormatado(bytes);
}

export function formatarTamanhoDeArquivoSemCasaDecimalZero(bytes: number | null): string {
  return tamanhoFormatado(bytes).replace(/,0 (?=KB|MB)/, ' ');
}

function tamanhoFormatado(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes)) return 'tamanho indisponível';
  if (bytes < BYTES_POR_KB) return `${bytes} B`;
  if (bytes < BYTES_POR_MB) return `${numeroDoTamanho(bytes / BYTES_POR_KB)} KB`;
  return `${numeroDoTamanho(bytes / BYTES_POR_MB)} MB`;
}

function numeroDoTamanho(valor: number): string {
  return valor.toFixed(1).replace('.', ',');
}
