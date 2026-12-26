import type { DocumentoDoResultadoDto } from '@uniplus/shared-data/selecao';

export function nomesNaOrdemDeAssinar(documento: DocumentoDoResultadoDto): readonly string[] {
  const assinantes = [...(documento.assinantes ?? [])];
  return assinantes.sort((a, b) => a.posicao - b.posicao).map((assinante) => assinante.nome);
}
