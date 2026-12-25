/** As análises publicadas e as bancas delas, só as das unidades em que a pessoa consulta bancas. */
export interface AnalisesComBancasDoProcessoDto {
  readonly analises: readonly AnaliseComBancasDoProcessoDto[];
}

/** Uma análise de uma fase ou de uma etapa dela, na ordem do edital. */
export interface AnaliseComBancasDoProcessoDto {
  readonly fase: {
    readonly id: string;
    readonly codigo: string;
    readonly nome: string;
    readonly organizadaEmChamadas: boolean;
  };
  /** `null` quando a banca é da própria fase. */
  readonly etapa: { readonly id: string; readonly nome: string } | null;
  /** A unidade que cuida desta análise. */
  readonly unidade: { readonly sigla: string; readonly nome: string };
  readonly bancaDeclaradaId: string;
  /** O nome da banca. */
  readonly rotulo: string;
  /** Códigos das categorias de documento atendidas; vazio quando são todas. */
  readonly categorias: readonly string[];
  /** Distingue duas análises do mesmo tipo no mesmo lugar. */
  readonly modalidades: readonly string[];
  /** As bancas declaradas que fazem a análise; `numero` recomeça em cada uma. */
  readonly bancas: readonly { readonly bancaId: string; readonly numero: number }[];
}
