import type { LocalDaBancaDeAvaliacao } from '@uniplus/shared-data/selecao';

export const SEGMENTO_DA_ANALISE = 'analise-documental';
export const SEGMENTO_DA_PRE_ANALISE = 'pre-analise';
export const SEGMENTO_DA_VOTACAO = 'votacao';

function rotaDaBanca(local: LocalDaBancaDeAvaliacao, segmento: string): string[] {
  const { processoId, faseId, etapaId, bancaId } = local;
  const banca = ['fases', faseId, 'etapas', etapaId, 'bancas', bancaId];
  return ['/processo-seletivo', processoId, ...banca, segmento];
}

/** O endereço da lista de cadastros de uma banca; o de um cadastro acrescenta o identificador. */
export function rotaDaAnaliseDocumental(local: LocalDaBancaDeAvaliacao): string[] {
  return rotaDaBanca(local, SEGMENTO_DA_ANALISE);
}

export function rotaDaPreAnalise(local: LocalDaBancaDeAvaliacao): string[] {
  return rotaDaBanca(local, SEGMENTO_DA_PRE_ANALISE);
}

export function rotaDaVotacao(local: LocalDaBancaDeAvaliacao): string[] {
  return rotaDaBanca(local, SEGMENTO_DA_VOTACAO);
}

export function rotaDasSessoes(local: LocalDaBancaDeAvaliacao): string[] {
  return rotaDaBanca(local, 'sessoes');
}
