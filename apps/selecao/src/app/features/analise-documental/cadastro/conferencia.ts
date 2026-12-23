import {
  RespostaDaConferenciaCodigo,
  type RespostaDaConferencia,
} from '@uniplus/shared-data/selecao';

export const ROTULO_DA_RESPOSTA = {
  [RespostaDaConferenciaCodigo.ATENDIDO]: 'Atendido',
  [RespostaDaConferenciaCodigo.NAO_ATENDIDO]: 'Não atendido',
  [RespostaDaConferenciaCodigo.NAO_SE_APLICA]: 'Não se aplica',
} as const;

/** A resposta de cada item marcado, pela chave dele; item sem chave está sem marcação. */
export type RespostasDaConferencia = Readonly<Partial<Record<string, RespostaDaConferencia>>>;

/** Uma mudança que a pessoa fez em um item; resposta nula tira a marcação. */
export interface MarcacaoFeita {
  readonly chave: string;
  readonly resposta: RespostaDaConferencia | null;
}

export function comMarcacao(
  respostas: RespostasDaConferencia,
  { chave, resposta }: MarcacaoFeita,
): RespostasDaConferencia {
  return { ...respostas, [chave]: resposta ?? undefined };
}
