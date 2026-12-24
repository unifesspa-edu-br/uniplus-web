import type { ProblemDetails } from '@uniplus/shared-core/http';
import type { PedidoDeVotoDto } from '@uniplus/shared-data/selecao';
import { mensagensDasRecusas, type TabelaDeRecusas } from '@uniplus/shared-ui/components';

import { falhasNasMarcacoes } from '../cadastro/recusas-das-marcacoes';
import { TEXTOS_DA_VERSAO_DO_CADASTRO } from '../cadastro/textos-da-versao-do-cadastro';

export const TABELA_DA_VOTACAO: TabelaDeRecusas = {
  prefixos: ['uniplus.selecao.'],
  textos: {
    ...TEXTOS_DA_VERSAO_DO_CADASTRO,
    'votacao.numero_encerrado':
      'A votação informada já não é a que está valendo. Confira a situação na tela.',
  },
};

export interface ErrosDoVoto {
  readonly sentido: string;
  readonly observacao: string;
  /** Pela chave do item. */
  readonly marcacoes: Readonly<Record<string, string>>;
}

export const SEM_ERROS_DO_VOTO: ErrosDoVoto = { sentido: '', observacao: '', marcacoes: {} };

/** A distribuição é pelo campo: o mesmo código de tamanho serve a mais de um. */
function doCampo(problema: ProblemDetails, campo: string): string {
  const causas = (problema.errors ?? []).filter((causa) => causa.field === campo);
  if (causas.length === 0) return '';
  return mensagensDasRecusas({ ...problema, errors: causas }, TABELA_DA_VOTACAO).join(' ');
}

export function errosDaRecusaDoVoto(
  problema: ProblemDetails | null | undefined,
  enviado: PedidoDeVotoDto | undefined,
): ErrosDoVoto {
  if (!problema || !enviado) return SEM_ERROS_DO_VOTO;
  return {
    sentido: doCampo(problema, 'sentido'),
    observacao: doCampo(problema, 'observacao'),
    marcacoes: falhasNasMarcacoes(problema, enviado.marcacoes, TABELA_DA_VOTACAO),
  };
}
