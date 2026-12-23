import type { ProblemDetails } from '@uniplus/shared-core/http';
import type { ConclusaoDaPreAnaliseDto } from '@uniplus/shared-data/selecao';

import {
  mensagensDasRecusas,
  type TabelaDeRecusas,
} from '../../../envio-de-comando/causas-da-recusa';
import { chaveDaCausa } from '../cadastro/marcacoes-por-gravar';

const SEM_VERSAO =
  'Não foi possível conferir qual versão do cadastro você estava vendo. Confira e envie de novo.';

export const TABELA_DA_PRE_ANALISE: TabelaDeRecusas = {
  prefixos: ['uniplus.selecao.'],
  textos: {
    // Os textos da API mandam recarregar o cadastro, o que a tela já faz sozinha.
    'avaliacao.precondicao_falhou':
      'O cadastro mudou depois que você o abriu. Confira o que está na tela e envie de novo.',
    'avaliacao.precondicao_requerida': SEM_VERSAO,
    precondicao_malformada: SEM_VERSAO,
    'conferencia_da_banca.alterada_em_outra_aba':
      'As marcações da lista de conferência mudaram em outra aba. O que você marcou aqui foi mantido: confira a lista antes de concluir.',
  },
};

/** O motivo de cada item da lista que a recusa da conclusão aponta. */
export function errosDasMarcacoes(
  problema: ProblemDetails | null,
  enviado: ConclusaoDaPreAnaliseDto | undefined,
): Readonly<Record<string, string>> {
  const erros: Record<string, string> = {};
  for (const causa of problema?.errors ?? []) {
    const chave = chaveDaCausa(causa, enviado?.marcacoes ?? []);
    if (problema && chave) {
      [erros[chave]] = mensagensDasRecusas({ ...problema, errors: [causa] }, TABELA_DA_PRE_ANALISE);
    }
  }
  return erros;
}
