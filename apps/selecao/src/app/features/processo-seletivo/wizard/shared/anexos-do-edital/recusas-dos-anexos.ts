import { campoDoAnexo } from './anexos-do-edital';
import type { AnexoDoEdital } from '../../processo-seletivo.models';
import type { RecusaOrdenada } from '../recusas/ordem-das-recusas';

/** Associa cada recusa à lista que a API conferiu, sem perder as que não identificam um item. */
export function separarRecusasDosAnexos(
  recusas: readonly RecusaOrdenada[],
  anexos: readonly AnexoDoEdital[],
): { porDocumento: ReadonlyMap<string, readonly RecusaOrdenada[]>; daLista: RecusaOrdenada[] } {
  const porDocumento = new Map<string, RecusaOrdenada[]>();
  const daLista: RecusaOrdenada[] = [];
  for (const recusa of recusas) {
    const documentoId = documentoDaRecusa(recusa.campo, anexos);
    if (documentoId === undefined) daLista.push(recusa);
    else porDocumento.set(documentoId, [...(porDocumento.get(documentoId) ?? []), recusa]);
  }
  return { porDocumento, daLista };
}

function documentoDaRecusa(campo: string, anexos: readonly AnexoDoEdital[]): string | undefined {
  const partes = campoDoAnexo(campo);
  return partes && ['.nome', '.documentoId'].includes(partes.resto)
    ? anexos[partes.posicao]?.documentoAPublicarId
    : undefined;
}
