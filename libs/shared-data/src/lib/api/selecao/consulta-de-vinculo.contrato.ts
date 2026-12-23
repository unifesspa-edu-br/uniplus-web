/**
 * Escrito à mão, com os nomes que o contrato gerado terá, enquanto a API não publica a consulta de
 * vínculo. Este arquivo sai quando os tipos gerados a trouxerem.
 */
export enum SituacaoDaConsultaDeVinculoCodigo {
  NAO_SE_APLICA = 'NAO_SE_APLICA',
  PENDENTE = 'PENDENTE',
  COM_VINCULO = 'COM_VINCULO',
  SEM_VINCULO = 'SEM_VINCULO',
}

/** Se a pessoa tem vínculo ativo de graduação na Unifesspa, até onde a API conseguiu verificar. */
export interface ConsultaDeVinculoDto {
  readonly situacao: {
    readonly codigo: SituacaoDaConsultaDeVinculoCodigo;
    readonly rotulo: string;
  };
  /** Instante em UTC, ou nulo enquanto não há resultado. */
  readonly consultadaEm: string | null;
  /** A API aceita um pedido de verificação agora. */
  readonly podeVerificar: boolean;
}
