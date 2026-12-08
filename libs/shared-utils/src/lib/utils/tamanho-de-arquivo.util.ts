const BYTES_POR_KB = 1024;
export const BYTES_POR_MEGABYTE = BYTES_POR_KB * 1024;

/**
 * Tamanho legível em pt-BR (B, KB ou MB, com até uma casa decimal); sem número, "tamanho indisponível".
 * Com unidadeMinima em KB, omite bytes e mostra "< 0,1 KB" para valores positivos que arredondariam a zero.
 */
export function formatarTamanhoDeArquivo(
  bytes: number | null,
  opcoes?: { readonly unidadeMinima: 'KB' },
): string {
  if (bytes === null || !Number.isFinite(bytes)) return 'tamanho indisponível';
  if (bytes < BYTES_POR_KB && opcoes?.unidadeMinima !== 'KB') return `${bytes} B`;
  if (bytes > 0 && bytes < BYTES_POR_KB * 0.05) return '< 0,1 KB';

  const tamanhoEmKbArredondado = Math.round((bytes / BYTES_POR_KB) * 10) / 10;
  if (tamanhoEmKbArredondado < BYTES_POR_KB) return `${numeroDoTamanho(tamanhoEmKbArredondado)} KB`;
  return `${numeroDoTamanho(bytes / BYTES_POR_MEGABYTE)} MB`;
}

function numeroDoTamanho(valor: number): string {
  return valor.toLocaleString('pt-BR', { maximumFractionDigits: 1, useGrouping: false });
}
