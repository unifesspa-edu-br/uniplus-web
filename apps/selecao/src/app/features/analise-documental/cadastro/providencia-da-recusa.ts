import { STATUS_HTTP, type ProblemDetails } from '@uniplus/shared-core/http';
import { mensagensDasRecusas, type TabelaDeRecusas } from '@uniplus/shared-ui/components';

import { ehRecusaDeAcesso, ehRecusaSoDaAcao } from '../../../acesso/recusa-de-acesso';
import type { RetiradaDoCadastro } from './cadastro-retirado.component';
import { retiradaPorFaltaDeAcesso, retiradaPorFimDoAcesso } from './leitura-do-cadastro';

/**
 * O que fazer com o cadastro em tela depois de uma recusa: tirar os dados, porque ele não é mais
 * da pessoa ou já não se altera; conferir o acesso, porque só a ação foi negada; ler de novo,
 * porque mudou; ou nada, porque o problema é o preenchido.
 */
export type ProvidenciaDaRecusa = 'retirar' | 'conferir' | 'reler' | 'nenhuma';

export const CODIGO_DE_PRAZO_ENCERRADO = 'uniplus.selecao.pre_analise.prazo_encerrado';

const COM_OUTRA_PESSOA = 'uniplus.selecao.avaliacao.nao_atribuida_a_voce';
const PUBLICADO = 'uniplus.selecao.avaliacao.resultado_publicado';
const CODIGOS_QUE_RETIRAM = [COM_OUTRA_PESSOA, PUBLICADO];
const RESULTADO_PUBLICADO =
  'O resultado foi publicado, e este cadastro não recebe mais alterações.';

const STATUS_DE_MUDANCA: readonly number[] = [
  STATUS_HTTP.CONFLITO,
  STATUS_HTTP.PRECONDICAO_FALHOU,
  STATUS_HTTP.PRECONDICAO_EXIGIDA,
];

function codigosDa(problema: ProblemDetails): readonly string[] {
  return [problema.code, ...(problema.errors ?? []).map((causa) => causa.code)];
}

export function providenciaDaRecusa(problema: ProblemDetails): ProvidenciaDaRecusa {
  const codigos = codigosDa(problema);
  const retira = codigos.some((codigo) => CODIGOS_QUE_RETIRAM.includes(codigo));
  if (ehRecusaSoDaAcao(problema)) return 'conferir';
  if (ehRecusaDeAcesso(problema) || retira) return 'retirar';
  return mudouNoServidor(problema) ? 'reler' : 'nenhuma';
}

/** A recusa diz que o cadastro deixou de ser da pessoa; o resultado publicado não diz isso. */
export function recusaEncerraOAcesso(problema: ProblemDetails): boolean {
  const retira = providenciaDaRecusa(problema) === 'retirar';
  return retira && !codigosDa(problema).includes(PUBLICADO);
}

/** O que foi lido já não vale: a versão, a situação ou o prazo mudaram. */
export function mudouNoServidor(problema: ProblemDetails): boolean {
  if (STATUS_DE_MUDANCA.includes(problema.status)) return true;
  return codigosDa(problema).some(
    (codigo) => codigo === CODIGO_DE_PRAZO_ENCERRADO || codigo.endsWith('precondicao_malformada'),
  );
}

/**
 * O que fica no lugar do cadastro quando a recusa de um ato o tira da tela. O resultado publicado
 * não encerra o acesso.
 */
export function retiradaPelaRecusaDoAto(
  problema: ProblemDetails,
  titulo: string,
  tabela: TabelaDeRecusas,
): RetiradaDoCadastro {
  const porAcesso = retiradaPorFaltaDeAcesso(problema, titulo);
  if (porAcesso) return porAcesso;
  const codigos = codigosDa(problema);
  if (codigos.includes(PUBLICADO)) return { titulo, mensagens: [RESULTADO_PUBLICADO] };
  const daApi = mensagensDasRecusas(problema, tabela);
  return codigos.includes(COM_OUTRA_PESSOA)
    ? retiradaPorFimDoAcesso(titulo, daApi)
    : { titulo, mensagens: daApi };
}
