export type FalhaLocalDaRetificacao = {
  readonly origem: 'web';
  readonly tipo: 'versao_alterada';
  readonly mensagem: string;
};

export type RecusasLocaisDaConferencia = Omit<
  import('@uniplus/shared-core/http').ProblemDetails,
  'code'
> & {
  readonly origem: 'web';
  readonly tipo: 'recusas_da_conferencia';
  readonly errors: readonly import('@uniplus/shared-core/http').ProblemValidationError[];
};

export type FalhaDaPublicacao =
  | import('@uniplus/shared-core/http').ProblemDetails
  | RecusasLocaisDaConferencia;
