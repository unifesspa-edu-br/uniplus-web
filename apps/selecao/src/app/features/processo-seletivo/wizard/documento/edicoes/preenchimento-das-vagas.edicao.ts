import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';

type Preenchimento = NonNullable<DocumentoDaConfiguracao['preenchimentoDasVagas']>;

export function definirPreenchimentoDasVagas(
  documento: DocumentoDaConfiguracao,
  bloco: Preenchimento | null | undefined,
): DocumentoDaConfiguracao {
  if (bloco == null) return documento;
  const copia = { ...documento, preenchimentoDasVagas: bloco };
  delete copia.ordemDeRemanejamento;
  return copia;
}

export function preenchimentoDoDocumento(documento: DocumentoDaConfiguracao): Preenchimento | null {
  return documento.preenchimentoDasVagas ?? null;
}
