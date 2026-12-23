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

/** Como anda a gravação da marcação de um item, dito por quem a grava. */
export type SituacaoDaGravacao =
  | { readonly situacao: 'gravada' | 'gravando' | 'por-gravar' }
  | { readonly situacao: 'falha'; readonly motivo: string };

export type GravacaoDasRespostas = Readonly<Partial<Record<string, SituacaoDaGravacao>>>;

export function comMarcacao(
  respostas: RespostasDaConferencia,
  { chave, resposta }: MarcacaoFeita,
): RespostasDaConferencia {
  return { ...respostas, [chave]: resposta ?? undefined };
}

/** O que a pessoa escolheu em cada item e ainda não está gravado; nulo é a marcação retirada. */
export type EscolhasPorGravar = Readonly<Record<string, RespostaDaConferencia | null>>;

/**
 * A escolha só deixa de ser guardada quando é igual ao que está gravado e não há gravação em
 * curso nem pendente no item: a que termina pode ser a de uma marcação anterior.
 */
export function escolhasPorGravar(
  gravadas: RespostasDaConferencia,
  gravacao: GravacaoDasRespostas,
  escolhas: EscolhasPorGravar,
): EscolhasPorGravar {
  const guardadas = Object.entries(escolhas).filter(
    ([chave, resposta]) => resposta !== (gravadas[chave] ?? null) || emAndamento(gravacao[chave]),
  );
  return Object.fromEntries(guardadas);
}

function emAndamento(estado: SituacaoDaGravacao | undefined): boolean {
  return estado !== undefined && estado.situacao !== 'gravada';
}

function rotuloGravado(resposta: RespostaDaConferencia | undefined): string {
  return resposta ? ROTULO_DA_RESPOSTA[resposta] : 'sem marcação';
}

/** O que se escreve no item; vazio quando não há o que dizer sobre a gravação. */
export function textoDaGravacao(
  estado: SituacaoDaGravacao | undefined,
  gravada: RespostaDaConferencia | undefined,
  escolhida: RespostaDaConferencia | undefined,
): string {
  const igual = gravada === escolhida;
  if (!emAndamento(estado) && igual) return gravada ? 'Gravada.' : '';
  const antes = igual ? '' : ` O que está gravado: ${rotuloGravado(gravada)}.`;
  if (estado?.situacao === 'falha') return `Não foi gravada: ${estado.motivo}${antes}`;
  return `${estado?.situacao === 'gravando' ? 'Gravando.' : 'Ainda não gravada.'}${antes}`;
}
