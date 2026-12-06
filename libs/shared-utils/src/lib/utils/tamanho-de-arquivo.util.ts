const BYTES_POR_KB = 1024;
const BYTES_POR_MB = BYTES_POR_KB * 1024;

/** Tamanho legível em pt-BR (B, KB ou MB, com até uma casa decimal); sem número, "tamanho indisponível". */
export function formatarTamanhoDeArquivo(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes)) return 'tamanho indisponível';
  if (bytes < BYTES_POR_KB) return `${bytes} B`;

  const tamanhoEmKbArredondado = Math.round((bytes / BYTES_POR_KB) * 10) / 10;
  if (tamanhoEmKbArredondado < BYTES_POR_KB) return `${numeroDoTamanho(tamanhoEmKbArredondado)} KB`;
  return `${numeroDoTamanho(bytes / BYTES_POR_MB)} MB`;
}

function numeroDoTamanho(valor: number): string {
  return valor.toLocaleString('pt-BR', { maximumFractionDigits: 1, useGrouping: false });
}
