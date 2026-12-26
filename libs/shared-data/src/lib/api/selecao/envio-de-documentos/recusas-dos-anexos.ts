/** Associa cada recusa à lista que a API conferiu, sem perder as demais. */
export function separarRecusasDosAnexos<R extends { campo: string }>(
  recusas: readonly R[],
  anexos: readonly { documentoAPublicarId?: string }[],
): { porDocumento: ReadonlyMap<string, readonly R[]>; daLista: R[] } {
  const porDocumento = new Map<string, R[]>();
  const daLista: R[] = [];
  for (const recusa of recusas) {
    const id = documentoDaRecusa(recusa.campo, anexos);
    if (id === undefined) daLista.push(recusa);
    else porDocumento.set(id, [...(porDocumento.get(id) ?? []), recusa]);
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

export function campoDoAnexo(campo: string): { posicao: number; resto: string } | null {
  const partes = /^anexos\[(\d+)\](.*)$/.exec(campo);
  return partes ? { posicao: Number(partes[1]), resto: partes[2] } : null;
}
