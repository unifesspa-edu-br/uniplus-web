import type { ExigenciaLocalizada } from './consulta-das-exigencias';

export function sufixoDaPosicao(indice: number, total: number): string {
  return total > 1 && indice >= 0 ? ` (${indice + 1}º de ${total})` : '';
}

export function nomesDasExigencias(
  declaracoes: readonly ExigenciaLocalizada[],
  nomeDoTipo: (identificador: string) => string,
): ReadonlyMap<string, string> {
  return new Map(
    declaracoes.map((item) => [
      item.identificadorNoRascunho,
      nomeDoTipo(item.identificadorNoRascunho) + posicaoNaFase(item, declaracoes),
    ]),
  );
}

function posicaoNaFase(
  item: ExigenciaLocalizada,
  declaracoes: readonly ExigenciaLocalizada[],
): string {
  const iguais = declaracoes.filter(
    (outra) => outra.documento.tipoDocumentoId === item.documento.tipoDocumentoId,
  );
  const indice = iguais.findIndex(
    (outra) => outra.identificadorNoRascunho === item.identificadorNoRascunho,
  );
  return sufixoDaPosicao(indice, iguais.length);
}
