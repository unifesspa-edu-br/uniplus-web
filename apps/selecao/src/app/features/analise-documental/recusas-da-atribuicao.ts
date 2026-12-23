import type { ProblemDetails, ProblemValidationError } from '@uniplus/shared-core/http';

import { recusaVista, type RecusaVista } from '@uniplus/shared-ui/components';
import type { RecusaDoComando } from '@uniplus/shared-core/http';
import { TEXTO_DA_ATRIBUICAO_MUDOU } from './assuncao-de-cadastro';

const CAMPO_DO_CODIGO: Readonly<Record<string, string>> = {
  'uniplus.validacao.obrigatorio': 'designacaoId',
  'uniplus.selecao.avaliacao.destino_indisponivel': 'designacaoId',
  'uniplus.selecao.banca.impedida_por_inscricao_no_processo': 'designacaoId',
  'uniplus.selecao.avaliacao.justificativa_invalida': 'justificativa',
};

/** Os textos da API que mandam atualizar a lista, o que a tela já faz sozinha. */
const TEXTO_NA_TELA: Readonly<Record<string, string>> = {
  'uniplus.selecao.avaliacao.atribuicao_mudou': TEXTO_DA_ATRIBUICAO_MUDOU,
};

export type CadastroNaPosicao = (posicao: number) => string | null;

function posicaoNoPedido(campo: string | undefined): number | null {
  const indice = /^avaliacaoIds\[(\d+)\]$/.exec(campo ?? '')?.[1];
  return indice === undefined ? null : Number(indice);
}

function comOCadastro(
  causa: ProblemValidationError,
  cadastroNa: CadastroNaPosicao,
): ProblemValidationError {
  const posicao = posicaoNoPedido(causa.field);
  const cadastro = posicao === null ? null : cadastroNa(posicao);
  const texto = TEXTO_NA_TELA[causa.code] ?? causa.message;
  return { ...causa, message: cadastro === null ? texto : `${cadastro}. ${texto}` };
}

function problemaComOsCadastros(
  problema: ProblemDetails,
  cadastroNa: CadastroNaPosicao,
): ProblemDetails {
  if (!problema.errors) return problema;
  return { ...problema, errors: problema.errors.map((causa) => comOCadastro(causa, cadastroNa)) };
}

/** A causa que aponta uma posição do pedido sai com o cadastro a que se refere. */
export function recusaDaAtribuicao(
  recusa: RecusaDoComando | null,
  cadastroNa: CadastroNaPosicao,
): RecusaVista {
  const problema = recusa?.problema;
  const citada =
    recusa && problema
      ? { ...recusa, problema: problemaComOsCadastros(problema, cadastroNa) }
      : recusa;
  return recusaVista(citada, CAMPO_DO_CODIGO, { prefixos: [], textos: {} });
}
