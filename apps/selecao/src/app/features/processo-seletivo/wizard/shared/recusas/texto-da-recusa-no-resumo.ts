import { causasSemRepeticaoExata } from './causas-sem-repeticao-exata';
import {
  paginaDoErro,
  type ProblemDetails,
  type ProblemValidationError,
} from '@uniplus/shared-core/http';
import type { RecusaDoCampo } from '@uniplus/shared-ui/components';

/** A recusa apresentada no resumo. */
export type RecusaNoResumo = RecusaDoCampo & { readonly lugar?: string };

export function textoDaRecusaNoResumo(recusa: RecusaNoResumo): string {
  const mensagem =
    recusa.mensagem || 'Não foi possível aceitar esta alteração. Confira os dados e tente de novo.';
  const pagina = recusa.pagina === null ? '' : `; entenda a recusa em ${recusa.pagina}`;
  const codigo = recusa.codigo ? ` (código ${recusa.codigo}${pagina})` : '';
  return `${recusa.lugar ? `${recusa.lugar}: ` : ''}${mensagem}${codigo}`;
}

/** Mantém a primeira ocorrência de cada linha. */
export function linhasSemRepeticao(linhas: readonly string[]): string[] {
  return [...new Set(linhas)];
}

/** O nome visível do lugar que o `field` de uma causa aponta, quando a tela o conhece. */
export type LugarDoCampo = (
  campo: string,
  codigo: string,
  causa: ProblemValidationError,
) => string | undefined;

export type ComparacaoDasRecusas = 'causas recebidas' | 'linhas exibidas';

/** Lista as causas na ordem recebida, sem repetir a mesma recusa. */
export function resumoDasCausas(
  problema: ProblemDetails,
  lugarDoCampo: LugarDoCampo = () => undefined,
  comparacao: ComparacaoDasRecusas = 'linhas exibidas',
): string[] {
  const causas = causasParaResumo(problema, comparacao);
  const recusas = causas.map((causa) => ({
    codigo: causa.code,
    mensagem: causa.message,
    pagina: paginaDoErro(problema, causa.code),
    lugar: causa.field === undefined ? undefined : lugarDoCampo(causa.field, causa.code, causa),
  }));
  const linhas = recusas.map(textoDaRecusaNoResumo);
  return comparacao === 'causas recebidas' ? linhas : linhasSemRepeticao(linhas);
}

function causasParaResumo(problema: ProblemDetails, comparacao: ComparacaoDasRecusas) {
  return comparacao === 'causas recebidas'
    ? causasSemRepeticaoExata(problema)
    : (problema.errors ?? []);
}

/** O que a recusa diz da gravação como um todo, a partir do `code` da resposta. */
export interface ExplicacaoDaRaiz {
  /** O texto próprio do `code` da resposta, quando a tela o tem. */
  readonly doCodigo: string | null;
  /** O motivo da recusa quando não há nenhuma causa. */
  readonly motivo: () => string;
}

/**
 * O resumo do passo depois de uma gravação recusada. Sem nenhuma causa em `errors[]`, a recusa é
 * da raiz e o `code` dela é que se explica. Com causas, o resumo traz o texto do `code` (se há) e
 * todas as causas, na ordem recebida.
 */
export function resumoDaGravacaoRecusada(
  problema: ProblemDetails,
  raiz: ExplicacaoDaRaiz,
  lugarDoCampo?: LugarDoCampo,
  comparacao: ComparacaoDasRecusas = 'linhas exibidas',
): string[] {
  if (!problema.errors?.length) return [raiz.doCodigo ?? raiz.motivo()];
  const doCodigo = raiz.doCodigo === null ? [] : [raiz.doCodigo];
  return [...doCodigo, ...resumoDasCausas(problema, lugarDoCampo, comparacao)];
}
