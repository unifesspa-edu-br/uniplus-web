import type { ArquivoPublicoDto } from '@uniplus/shared-data/configuracao';
import { formatarTamanhoDeArquivo } from '@uniplus/shared-utils';

export function textoDoDownload(nome: string, arquivo: ArquivoPublicoDto): string {
  return `Baixar ${nome} (${arquivo.formato}, ${formatarTamanhoDeArquivo(arquivo.tamanhoEmBytes)})`;
}
