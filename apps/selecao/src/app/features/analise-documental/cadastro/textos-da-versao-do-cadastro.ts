import type { TabelaDeRecusas } from '@uniplus/shared-ui/components';

const SEM_VERSAO =
  'Não foi possível conferir qual versão do cadastro você estava vendo. Confira e envie de novo.';

/** Os textos da API mandam recarregar o cadastro, o que a tela já faz sozinha. */
export const TEXTOS_DA_VERSAO_DO_CADASTRO: TabelaDeRecusas['textos'] = {
  'avaliacao.precondicao_falhou':
    'O cadastro mudou depois que você o abriu. Confira o que está na tela e envie de novo.',
  'avaliacao.precondicao_requerida': SEM_VERSAO,
  precondicao_malformada: SEM_VERSAO,
};
