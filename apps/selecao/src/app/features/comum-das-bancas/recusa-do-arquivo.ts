import {
  type ProblemDetails,
  type ProblemI18nService,
  ehPedidoNaoEnviado,
} from '@uniplus/shared-core/http';

import { ehRecusaSoDaAcao } from '../../acesso/recusa-de-acesso';
import { SEM_PERMISSAO_PARA_A_ACAO } from '../../acesso/textos-da-recusa';
import { ARQUIVO_NAO_DISPONIVEL } from '../inscricoes/textos-da-abertura';

export const ARQUIVO_NAO_ENCONTRADO =
  'uniplus.selecao.documento_da_inscricao.arquivo_nao_encontrado';
const FALHA_AO_REGISTRAR = 'uniplus.autorizacao.registro_de_acesso.falha_ao_gravar';
const TEXTO_DA_RECUSA: Readonly<Record<string, string>> = {
  [ARQUIVO_NAO_ENCONTRADO]: ARQUIVO_NAO_DISPONIVEL,
  [FALHA_AO_REGISTRAR]:
    'Não foi possível registrar o seu acesso ao arquivo, e por isso ele não foi aberto.',
};

export interface TextoDaRecusaDoArquivo {
  readonly mensagem: string;
  /** O acesso não pôde ser registrado: o mesmo pedido pode ser feito de novo. */
  readonly podeTentarDeNovo: boolean;
}

export function textoDaRecusaDoArquivo(
  problema: ProblemDetails,
  problemI18n: ProblemI18nService,
): TextoDaRecusaDoArquivo {
  if (ehRecusaSoDaAcao(problema)) {
    return { mensagem: SEM_PERMISSAO_PARA_A_ACAO, podeTentarDeNovo: false };
  }
  const mensagem = TEXTO_DA_RECUSA[problema.code] ?? problemI18n.resolve(problema).title;
  const podeTentarDeNovo =
    problema.code === FALHA_AO_REGISTRAR || ehPedidoNaoEnviado(problema) || problema.status >= 500;
  return { mensagem, podeTentarDeNovo };
}
