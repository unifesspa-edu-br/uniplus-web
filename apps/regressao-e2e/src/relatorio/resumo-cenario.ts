export const ANOTACAO_RESUMO = 'regressao-resumo';

export interface ResumoCenario {
  readonly envio?: string;
  readonly modalidadesGravadas?: readonly string[];
  readonly fadaGravado?: boolean | null;
  readonly listaDeEsperaGravada?: string | null;
  readonly termosAceitos?: readonly string[];
}
