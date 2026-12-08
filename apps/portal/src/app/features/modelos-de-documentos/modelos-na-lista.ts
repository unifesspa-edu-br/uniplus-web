import type { ArquivoPublicoDto, ModeloPublicoDto } from '@uniplus/shared-data/configuracao';
import { formatarTamanhoDeArquivo, normalizarParaBusca } from '@uniplus/shared-utils';

export interface ArquivoNaLista extends ArquivoPublicoDto {
  readonly tamanho: string;
  readonly idDoTamanho: string;
}

export interface ModeloNaLista extends Omit<ModeloPublicoDto, 'arquivos'> {
  readonly arquivos: readonly ArquivoNaLista[];
  readonly complementoDoLink: string;
}

function posicaoDoFormato(formato: string): number {
  if (formato === 'DOCX') return 0;
  if (formato === 'PDF') return 1;
  return 2;
}

function prepararArquivos(
  arquivos: readonly ArquivoPublicoDto[],
  indice: number,
): ArquivoNaLista[] {
  return [...arquivos]
    .sort((a, b) => posicaoDoFormato(a.formato) - posicaoDoFormato(b.formato))
    .map((arquivo, posicao) => ({
      ...arquivo,
      tamanho: formatarTamanhoDeArquivo(arquivo.tamanhoEmBytes, { unidadeMinima: 'KB' }),
      idDoTamanho: `tamanho-modelo-${indice}-${posicao}`,
    }));
}

export function prepararModelosParaALista(modelos: readonly ModeloPublicoDto[]): ModeloNaLista[] {
  return modelos.map((modelo, indice) => ({
    ...modelo,
    complementoDoLink:
      modelos.filter((outro) => outro.nome === modelo.nome).length > 1
        ? `— ${modelo.nome} — ${modelo.tipoDeDocumento}`
        : `— ${modelo.nome}`,
    arquivos: prepararArquivos(modelo.arquivos, indice),
  }));
}

export function filtrarPorNomeOuTipo(
  modelos: readonly ModeloNaLista[],
  busca: string,
): ModeloNaLista[] {
  const termo = normalizarParaBusca(busca);
  return modelos.filter((modelo) =>
    [modelo.nome, modelo.tipoDeDocumento].some((texto) =>
      normalizarParaBusca(texto).includes(termo),
    ),
  );
}
