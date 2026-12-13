type DocumentoComFormularios = {
  readonly formularios?: readonly { readonly codigo: string }[];
};

export function formularioRetirado(
  base: DocumentoComFormularios,
  editado: DocumentoComFormularios,
): boolean {
  return (base.formularios ?? []).some(
    (anterior) => !(editado.formularios ?? []).some((atual) => atual.codigo === anterior.codigo),
  );
}
