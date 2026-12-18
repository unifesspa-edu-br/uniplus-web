export interface ParteParaNomear {
  readonly edicao: string;
  readonly numero: number;
  readonly totalDePartes: number;
}

/**
 * O nome do arquivo de uma parte do envio. O identificador do processo no início separa os
 * arquivos de processos diferentes na mesma pasta; sem ele, o nome é genérico.
 */
export function nomeDoArquivoDeEnvio(identificador: string | null, parte: ParteParaNomear): string {
  const inicio = identificador ?? 'notas-do-enem';
  return `${inicio}-envio-${parte.edicao}-parte-${parte.numero}-de-${parte.totalDePartes}.txt`;
}
