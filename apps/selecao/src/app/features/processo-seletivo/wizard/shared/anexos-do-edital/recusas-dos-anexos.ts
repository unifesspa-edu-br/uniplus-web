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
    const posicao = /^anexos\[(\d+)\]\.(?:nome|documentoId)$/.exec(recusa.campo);
    const documentoId = posicao ? anexos[Number(posicao[1])]?.documentoAPublicarId : undefined;
    if (documentoId === undefined) daLista.push(recusa);
    else porDocumento.set(documentoId, [...(porDocumento.get(documentoId) ?? []), recusa]);
  }
  return { porDocumento, daLista };
}
