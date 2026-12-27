import type { ProblemDetails } from '@uniplus/shared-core/http';
import type { ConclusaoDaPreAnaliseDto } from '@uniplus/shared-data/selecao';

import type { TabelaDeRecusas } from '@uniplus/shared-ui/components';
import { falhasApontadas, type FalhasPorParte } from '../cadastro/recusas-do-rascunho';
import { TEXTOS_DA_VERSAO_DO_CADASTRO } from '../cadastro/textos-da-versao-do-cadastro';

export const TABELA_DA_PRE_ANALISE: TabelaDeRecusas = {
  prefixos: ['uniplus.selecao.'],
  textos: {
    ...TEXTOS_DA_VERSAO_DO_CADASTRO,
    'conferencia_da_banca.alterada_em_outra_aba':
      'As informações deste cadastro mudaram em outra aba. O que você fez aqui foi mantido: confira antes de concluir.',
  },
};

/** O motivo de cada marcação, pedido e parecer que a recusa da conclusão aponta. */
export function errosDaConclusao(
  problema: ProblemDetails | null,
  enviado: ConclusaoDaPreAnaliseDto | undefined,
): FalhasPorParte {
  if (!problema || !enviado) return { marcacoes: {}, pedidos: {}, parecer: {} };
  return falhasApontadas(problema, enviado, TABELA_DA_PRE_ANALISE);
}
