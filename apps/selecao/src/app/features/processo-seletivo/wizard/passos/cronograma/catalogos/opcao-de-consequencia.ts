export interface OpcaoDeConsequencia {
  readonly valor: string;
  readonly rotulo: string;
  readonly descricao?: string;
}

export const ROTULO_DA_CONSEQUENCIA_VAZIA = 'Não decide sozinha';
