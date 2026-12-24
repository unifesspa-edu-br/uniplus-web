import { STATUS_HTTP, type ProblemDetails } from '@uniplus/shared-core/http';

import { ehRecusaDeAcesso } from '../../../acesso/recusa-de-acesso';

/**
 * O que fazer com o cadastro em tela depois de uma recusa: tirar os dados, porque ele não é mais
 * da pessoa ou já não se altera; ler de novo, porque mudou; ou nada, porque o problema é o
 * preenchido.
 */
export type ProvidenciaDaRecusa = 'retirar' | 'reler' | 'nenhuma';

const CODIGOS_QUE_RETIRAM = [
  'uniplus.selecao.avaliacao.nao_atribuida_a_voce',
  'uniplus.selecao.avaliacao.resultado_publicado',
];

const STATUS_DE_MUDANCA: readonly number[] = [
  STATUS_HTTP.CONFLITO,
  STATUS_HTTP.PRECONDICAO_FALHOU,
  STATUS_HTTP.PRECONDICAO_EXIGIDA,
];

export function providenciaDaRecusa(problema: ProblemDetails): ProvidenciaDaRecusa {
  const { status } = problema;
  const codigos = [problema.code, ...(problema.errors ?? []).map((causa) => causa.code)];
  const retira = codigos.some((codigo) => CODIGOS_QUE_RETIRAM.includes(codigo));
  if (ehRecusaDeAcesso(problema) || retira) return 'retirar';
  return mudouNoServidor(status, codigos) ? 'reler' : 'nenhuma';
}

function mudouNoServidor(status: number, codigos: readonly string[]): boolean {
  if (STATUS_DE_MUDANCA.includes(status)) return true;
  return codigos.some((codigo) => codigo.endsWith('precondicao_malformada'));
}
