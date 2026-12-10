import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import type { AlteracoesDasExigencias } from './alteracoes-das-exigencias';

export function tiposPublicadosPorFase(
  base: DocumentoDaConfiguracao | undefined,
  alteracoes: AlteracoesDasExigencias,
): ReadonlyMap<string, readonly string[]> {
  const exigencias = (base?.documentosExigidos?.exigencias ?? [])
    .filter((item) => !alteracoes.retiradas.includes(item.chave))
    .concat(alteracoes.restauracoes.flatMap((item) => item.exigencias));
  return new Map(
    (base?.cronograma?.fases ?? []).map((fase) => [
      fase.tipoFaseCodigo,
      codigosDaFase(exigencias, fase.chave),
    ]),
  );
}

function codigosDaFase(
  exigencias: NonNullable<NonNullable<DocumentoDaConfiguracao['documentosExigidos']>['exigencias']>,
  chaveDaFase: string,
): string[] {
  return exigencias
    .filter((item) => item.faseChave === chaveDaFase)
    .flatMap((item) => (item.tipoDocumentoCodigo ? [item.tipoDocumentoCodigo] : []));
}
