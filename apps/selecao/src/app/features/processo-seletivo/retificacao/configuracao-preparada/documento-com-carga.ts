import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';

type Documentos = DocumentoDaConfiguracao['documentosExigidos'];

export function documentoComCarga(
  interno: DocumentoDaConfiguracao,
  atual: DocumentoDaConfiguracao,
  carregado: DocumentoDaConfiguracao,
): DocumentoDaConfiguracao {
  if (!carregado.documentosExigidos) return carregado;
  return {
    ...carregado,
    documentosExigidos: acrescentarDocumentos(
      interno.documentosExigidos,
      atual.documentosExigidos,
      carregado.documentosExigidos,
    ),
  };
}

function acrescentarDocumentos(
  anterior: Documentos,
  existente: Documentos,
  novo: Documentos,
): Documentos {
  return {
    ...anterior,
    exigencias: acrescentar(anterior?.exigencias, existente?.exigencias, novo?.exigencias),
    regrasDeComprovacao: acrescentar(
      anterior?.regrasDeComprovacao,
      existente?.regrasDeComprovacao,
      novo?.regrasDeComprovacao,
    ),
  };
}

function acrescentar<T>(
  anterior: readonly T[] = [],
  existente: readonly T[] = [],
  novo: readonly T[] = [],
): readonly T[] {
  return [...anterior, ...novo.slice(existente.length)];
}
