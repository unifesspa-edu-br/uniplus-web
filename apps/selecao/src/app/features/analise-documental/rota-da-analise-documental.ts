import type { LocalDaBancaDeAvaliacao } from '@uniplus/shared-data/selecao';

export const SEGMENTO_DA_ANALISE = 'analise-documental';
export const SEGMENTO_DA_PRE_ANALISE = 'pre-analise';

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
