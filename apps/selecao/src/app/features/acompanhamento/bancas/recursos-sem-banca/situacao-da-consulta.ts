import type { ProblemDetails, SituacaoDaLista } from '@uniplus/shared-core/http';

import { ehImpedimentoPorInscricao } from '../../../../acesso/recusa-de-acesso';

/** A recusa que tira a lista da tela; nas demais situações a página mostra a lista. */
export type RecusaDaConsulta = 'inscrito' | 'sem-acesso' | 'nao-encontrada' | null;

export function recusaDaConsulta(
  { estado }: SituacaoDaLista,
  problema: ProblemDetails | null,
): RecusaDaConsulta {
  if (estado === 'nao-encontrado') return 'nao-encontrada';
  if (estado !== 'acesso-negado') return null;
  return problema && ehImpedimentoPorInscricao(problema) ? 'inscrito' : 'sem-acesso';
}

export const TEXTOS_DA_RECUSA = {
  inscrito: {
    titulo: 'Você não pode ver estes recursos',
    descricao: 'Quem tem inscrição no processo seletivo não atua nas bancas dele.',
  },
  'sem-acesso': {
    titulo: 'Acesso negado',
    descricao: 'Você não tem permissão para ver os recursos que aguardam banca.',
  },
  'nao-encontrada': {
    titulo: 'Não foi possível abrir esta lista',
    descricao: 'A fase não foi encontrada ou você não tem acesso a ela.',
  },
} as const;

export function quantidadeQueAguarda(total: number): string {
  if (total === 0) return 'Nenhum recurso aguarda banca.';
  return total === 1 ? '1 recurso aguarda banca.' : `${total} recursos aguardam banca.`;
}
