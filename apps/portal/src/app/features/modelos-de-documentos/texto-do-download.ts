import type { ArquivoDoModeloDeDocumentoDto } from '@uniplus/shared-data/configuracao';
import { formatarTamanhoDeArquivo } from '@uniplus/shared-utils';

export function textoDoDownload(nome: string, arquivo: ArquivoDoModeloDeDocumentoDto): string {
  return `Baixar ${nome} (${arquivo.formato}, ${formatarTamanhoDeArquivo(arquivo.tamanhoEmBytes)})`;
}
