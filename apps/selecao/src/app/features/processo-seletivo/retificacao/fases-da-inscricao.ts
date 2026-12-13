type Documento = {
  readonly cronograma?: { readonly fases?: readonly { readonly tipoFaseCodigo: string }[] };
};
type Processo = {
  readonly cronogramaFases: readonly {
    readonly codigo: string;
    readonly tipoFase: { readonly coletaInscricao: boolean };
  }[];
};
type TipoDeFase = { readonly codigo: string; readonly coletaInscricao: boolean };

export function nenhumaFaseColetaInscricao(
  documento: Documento,
  processo: Processo | null,
  catalogo: readonly TipoDeFase[],
): { mostrar: boolean; obrigatorio: boolean } {
  const indicadores = (documento.cronograma?.fases ?? []).map((fase) =>
    indicadorDaFase(fase.tipoFaseCodigo, processo, catalogo),
  );
  const aplicavel = !indicadores.includes(true) && !indicadores.includes(undefined);
  return { mostrar: aplicavel, obrigatorio: aplicavel };
}

function indicadorDaFase(
  codigo: string,
  processo: Processo | null,
  catalogo: readonly TipoDeFase[],
) {
  const publicada = processo?.cronogramaFases?.find((item) => item.codigo === codigo);
  return (
    publicada?.tipoFase.coletaInscricao ??
    catalogo.find((item) => item.codigo === codigo)?.coletaInscricao
  );
}
