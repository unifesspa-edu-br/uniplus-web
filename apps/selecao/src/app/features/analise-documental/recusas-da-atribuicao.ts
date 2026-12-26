import type { ProblemDetails, ProblemValidationError } from '@uniplus/shared-core/http';

import { recusaVista, type RecusaVista } from '@uniplus/shared-ui/components';
import type { RecusaDoComando } from '@uniplus/shared-core/http';
import { CADASTRO_NAO_DISPONIVEL, comTextoDaPermissao } from '../../acesso/textos-da-recusa';
import { TEXTO_DA_ATRIBUICAO_MUDOU } from './assuncao-de-cadastro';

const CAMPO_DO_CODIGO: Readonly<Record<string, string>> = {
  'uniplus.validacao.obrigatorio': 'designacaoId',
  'uniplus.selecao.avaliacao.destino_indisponivel': 'designacaoId',
  'uniplus.selecao.banca.impedida_por_inscricao_no_processo': 'designacaoId',
  'uniplus.selecao.avaliacao.justificativa_invalida': 'justificativa',
};

/** O cadastro que a banca não encontra não é citado pelo nome da pessoa. */
const NAO_ENCONTRADO = 'uniplus.selecao.avaliacao.nao_encontrada';

/**
 * Os textos que a tela troca: o da API que manda atualizar a lista, o que ela já faz sozinha, e o
 * do cadastro que não está disponível.
 */
const TEXTO_NA_TELA: Readonly<Record<string, string>> = {
  'uniplus.selecao.avaliacao.atribuicao_mudou': TEXTO_DA_ATRIBUICAO_MUDOU,
  [NAO_ENCONTRADO]: CADASTRO_NAO_DISPONIVEL,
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
  const posicao = causa.code === NAO_ENCONTRADO ? null : posicaoNoPedido(causa.field);
  const cadastro = posicao === null ? null : cadastroNa(posicao);
  const texto = TEXTO_NA_TELA[causa.code] ?? causa.message;
  return { ...causa, message: cadastro === null ? texto : `${cadastro}. ${texto}` };
}

function problemaComOsCadastros(
  problema: ProblemDetails,
  cadastroNa: CadastroNaPosicao,
): ProblemDetails {
  if (!problema.errors?.length) {
    return { ...problema, detail: TEXTO_NA_TELA[problema.code] ?? problema.detail };
  }
  return { ...problema, errors: problema.errors.map((causa) => comOCadastro(causa, cadastroNa)) };
}

/** A causa que aponta uma posição do pedido sai com o cadastro a que se refere. */
export function recusaDaAtribuicao(
  recusa: RecusaDoComando | null,
  cadastroNa: CadastroNaPosicao,
): RecusaVista {
  const propria = comTextoDaPermissao(recusa);
  const problema = propria?.problema;
  const citada =
    propria && problema
      ? { ...propria, problema: problemaComOsCadastros(problema, cadastroNa) }
      : propria;
  return recusaVista(citada, CAMPO_DO_CODIGO, { prefixos: [], textos: {} });
}
