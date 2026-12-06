import type { ArquivoDoModeloDeDocumentoDto } from '@uniplus/shared-data/configuracao';
import { formatarTamanhoDeArquivoSemCasaDecimalZero } from '@uniplus/shared-utils';

export function textoDoDownload(nome: string, arquivo: ArquivoDoModeloDeDocumentoDto): string {
  return `Baixar ${nome} (${arquivo.formato}, ${formatarTamanhoDeArquivoSemCasaDecimalZero(arquivo.tamanhoEmBytes)})`;
}
