import { campoDoAnexo } from './anexos-do-edital';

/** Associa cada recusa à lista que a API conferiu, sem perder as que não identificam um item. */
export function separarRecusasDosAnexos<R extends { campo: string }>(
  recusas: readonly R[],
  anexos: readonly { documentoAPublicarId?: string }[],
): { porDocumento: ReadonlyMap<string, readonly R[]>; daLista: R[] } {
  const porDocumento = new Map<string, R[]>();
  const daLista: R[] = [];
  for (const recusa of recusas) {
    const documentoId = documentoDaRecusa(recusa.campo, anexos);
    if (documentoId === undefined) daLista.push(recusa);
    else porDocumento.set(documentoId, [...(porDocumento.get(documentoId) ?? []), recusa]);
  }
  return { porDocumento, daLista };
}

function documentoDaRecusa(
  campo: string,
  anexos: readonly { documentoAPublicarId?: string }[],
): string | undefined {
  const partes = campoDoAnexo(campo);
  return partes && ['.nome', '.documentoId'].includes(partes.resto)
    ? anexos[partes.posicao]?.documentoAPublicarId
    : undefined;
}
