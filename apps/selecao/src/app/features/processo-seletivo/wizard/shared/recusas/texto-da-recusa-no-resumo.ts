import { paginaDoErro, type ProblemDetails } from '@uniplus/shared-core/http';
import type { RecusaDoCampo } from '@uniplus/shared-ui/components';

import { posicaoDaPublicacao } from '../../passos/fase/campo-da-fase';
import { localDaRecusa } from './local-da-recusa';

/** A recusa que o resumo diz, com o `field` que a API deu quando ela veio de um campo. */
export type RecusaNoResumo = RecusaDoCampo & { readonly campo?: string; readonly lugar?: string };

/**
 * `Publicação 2: ` para a recusa à segunda linha da lista de publicações. O resumo não tem a
 * linha onde a recusa apareceria, e sem a posição duas recusas iguais a linhas diferentes
 * pareceriam uma só.
 */
function prefixoDaPublicacao(campo: string | undefined): string {
  const caminho = campo === undefined ? null : (localDaRecusa(campo)?.caminho ?? null);
  const posicao = caminho === null ? null : posicaoDaPublicacao(caminho);
  return posicao === null ? '' : `Publicação ${posicao + 1}: `;
}

/** O nome do lugar quando a tela o sabe; sem ele, só a posição da publicação, quando há. */
function prefixoDoLugar(recusa: RecusaNoResumo): string {
  return recusa.lugar ? `${recusa.lugar}: ` : prefixoDaPublicacao(recusa.campo);
}

export function textoDaRecusaNoResumo(recusa: RecusaNoResumo): string {
  const mensagem =
    recusa.mensagem || 'Não foi possível aceitar esta alteração. Confira os dados e tente de novo.';
  const pagina = recusa.pagina === null ? '' : `; entenda a recusa em ${recusa.pagina}`;
  const codigo = recusa.codigo ? ` (código ${recusa.codigo}${pagina})` : '';
  return `${prefixoDoLugar(recusa)}${mensagem}${codigo}`;
}

/** O mesmo campo com o mesmo código é uma recusa só; a primeira da lista vale. */
function semRepeticao(recusas: readonly RecusaNoResumo[]): RecusaNoResumo[] {
  const vistas = new Set<string>();
  return recusas.filter((recusa) => {
    const chave = `${recusa.campo ?? ''}\u0000${recusa.codigo}`;
    if (vistas.has(chave)) return false;
    vistas.add(chave);
    return true;
  });
}

/** O nome visível do lugar que o `field` de uma causa aponta, quando a tela o conhece. */
export type LugarDoCampo = (campo: string, codigo: string) => string | undefined;

/** Lista as causas na ordem recebida, sem repetir o mesmo campo e código. */
export function resumoDasCausas(
  problema: ProblemDetails,
  lugarDoCampo: LugarDoCampo = () => undefined,
): string[] {
  const recusas = (problema.errors ?? []).map((causa) => ({
    codigo: causa.code,
    mensagem: causa.message,
    pagina: paginaDoErro(problema, causa.code),
    campo: causa.field,
    lugar: causa.field === undefined ? undefined : lugarDoCampo(causa.field, causa.code),
  }));
  return semRepeticao(recusas).map(textoDaRecusaNoResumo);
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
): string[] {
  if (!problema.errors?.length) return [raiz.doCodigo ?? raiz.motivo()];
  const doCodigo = raiz.doCodigo === null ? [] : [raiz.doCodigo];
  return [...doCodigo, ...resumoDasCausas(problema, lugarDoCampo)];
}
