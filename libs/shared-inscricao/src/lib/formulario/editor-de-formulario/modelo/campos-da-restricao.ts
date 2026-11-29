/** Um campo anterior que a restrição pode citar: o código e o nome com que a tela o mostra. */
export interface CampoCitavel {
  readonly codigo: string;
  readonly nome: string;
}

/**
 * Os campos de onde as opções podem vir e, ao fim, o gravado que deixou de caber — para ser
 * desmarcado com aviso, e não sumir sem a pessoa ver.
 */
export function fontesComAsGravadas(
  oferecidas: readonly CampoCitavel[],
  gravadas: readonly string[],
  nomeDe: (codigo: string) => string | undefined,
): readonly CampoCitavel[] {
  const codigos = new Set(oferecidas.map((fonte) => fonte.codigo));
  const foraDaLista = gravadas
    .filter((codigo) => !codigos.has(codigo))
    .map((codigo) => ({
      codigo,
      nome: `${nomeDe(codigo) ?? codigo} (não vem antes deste campo ou tem opções que não cabem nele)`,
    }));
  return [...oferecidas, ...foraDaLista];
}

/** A UF gravada aparece mesmo que não esteja mais antes do município, para não ser trocada sem aviso. */
export function ufsComAGravada(
  ufs: readonly CampoCitavel[],
  gravada: string | undefined,
): readonly CampoCitavel[] {
  return gravada === undefined || ufs.some((uf) => uf.codigo === gravada)
    ? ufs
    : [{ codigo: gravada, nome: `${gravada} (não vem antes deste campo)` }, ...ufs];
}
