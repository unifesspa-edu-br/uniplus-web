import type { RecusaDoComando } from '@uniplus/shared-core/http';

import { ehRecusaSoDaAcao } from './recusa-de-acesso';

export const INSCRITO =
  'Você tem inscrição neste processo e, por isso, não pode atuar nesta banca.';
export const CADASTRO_NAO_DISPONIVEL = 'Este cadastro não está disponível para você.';
export const SEM_PERMISSAO_PARA_A_ACAO = 'Você não tem permissão para esta ação.';

/** A ação negada por permissão diz o mesmo em qualquer tela, no lugar da mensagem da API. */
export function comTextoDaPermissao(recusa: RecusaDoComando | null): RecusaDoComando | null {
  const problema = recusa?.problema;
  if (!recusa || !problema || !ehRecusaSoDaAcao(problema)) return recusa;
  const semCausas = { ...problema, detail: SEM_PERMISSAO_PARA_A_ACAO, errors: [] };
  return { ...recusa, problema: semCausas };
}
