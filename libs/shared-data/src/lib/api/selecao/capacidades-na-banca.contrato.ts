// Tipo provisório até a publicação do contrato pela API.
export interface BancaDeHomologacaoDto {
  readonly faseId: string;
  readonly bancaId: string;
  readonly nome: string;
}

/**
 * O que a pessoa pode fazer, no processo, por causa das bancas em que está designada. Cada campo é
 * verdadeiro quando existe ao menos uma banca do processo em que ela pode praticar aquele ato.
 */
export interface CapacidadesNaBancaDto {
  readonly gerarEnvioAoInep: boolean;
  readonly importarRetornoDoInep: boolean;
  readonly consultarRetornoDoInep: boolean;
  readonly consultarEnviosDoInep: boolean;
  readonly decidirHomologacao: boolean;
  readonly bancasDeHomologacao: readonly BancaDeHomologacaoDto[];
}
