import { TITULO_SEM_RESPOSTA, ehTextoDeFaltaDeResposta } from '@uniplus/shared-core/http';
import {
  RespostaDaConferenciaCodigo,
  type ItemDeConferenciaDto,
  type RespostaDaConferencia,
} from '@uniplus/shared-data/selecao';

import type { SituacaoDaGravacao } from './mudancas-por-gravar';

export const ROTULO_DA_RESPOSTA = {
  [RespostaDaConferenciaCodigo.ATENDIDO]: 'Atendido',
  [RespostaDaConferenciaCodigo.NAO_ATENDIDO]: 'Não atendido',
  [RespostaDaConferenciaCodigo.NAO_SE_APLICA]: 'Não se aplica',
} as const;

/** A resposta de cada item marcado, pela chave dele; item sem chave está sem marcação. */
export type RespostasDaConferencia = Readonly<Partial<Record<string, RespostaDaConferencia>>>;

interface MarcacaoRegistrada {
  readonly chave: string;
  readonly resposta: RespostaDaConferencia;
}

/** As marcações como se leem: o texto do item e o da resposta. */
export function marcacoesPorExtenso(
  marcacoes: readonly MarcacaoRegistrada[],
  itens: readonly ItemDeConferenciaDto[],
) {
  return marcacoes.map(({ chave, resposta }) => ({
    chave,
    item: itens.find((item) => item.chave === chave)?.texto ?? 'Item de conferência',
    resposta: ROTULO_DA_RESPOSTA[resposta],
  }));
}

/** Uma mudança que a pessoa fez em um item; resposta nula tira a marcação. */
export interface MarcacaoFeita {
  readonly chave: string;
  readonly resposta: RespostaDaConferencia | null;
}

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

export function rotuloGravado(resposta: RespostaDaConferencia | null | undefined): string {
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
  if (estado?.situacao === 'falha') return textoDaFalha(estado.motivo, igual, gravada);
  const antes = igual ? '' : ` O que está gravado: ${rotuloGravado(gravada)}.`;
  return `${estado?.situacao === 'gravando' ? 'Gravando.' : 'Ainda não gravada.'}${antes}`;
}

/** Sem resposta não se sabe se gravou: o item não afirma que não gravou nem o que está gravado. */
function textoDaFalha(
  motivo: string,
  igual: boolean,
  gravada: RespostaDaConferencia | undefined,
): string {
  if (ehTextoDeFaltaDeResposta(motivo)) {
    const antes = igual ? '' : ` Antes desta mudança: ${rotuloGravado(gravada)}.`;
    return `${TITULO_SEM_RESPOSTA}. ${motivo}${antes}`;
  }
  const antes = igual ? '' : ` O que está gravado: ${rotuloGravado(gravada)}.`;
  return `Não foi gravada: ${motivo}${antes}`;
}
