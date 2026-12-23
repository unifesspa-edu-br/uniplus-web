import type { LocalDaBancaDeAvaliacao } from '@uniplus/shared-data/selecao';

/** O endereço da lista de cadastros de uma banca; o de um cadastro acrescenta o identificador. */
export function rotaDaAnaliseDocumental(local: LocalDaBancaDeAvaliacao): string[] {
  const { processoId, faseId, etapaId, bancaId } = local;
  const banca = ['fases', faseId, 'etapas', etapaId, 'bancas', bancaId];
  return ['/processo-seletivo', processoId, ...banca, 'analise-documental'];
}
