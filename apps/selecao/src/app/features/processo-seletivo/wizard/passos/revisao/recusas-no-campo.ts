import { computed } from '@angular/core';
import { idsDeDescricao } from '@uniplus/shared-utils';

import type { RecusasDaPublicacao } from '../../shared/recusas/recusas-da-publicacao.service';
import { haRecusaAtiva, type RecusaOrdenada } from '../../shared/recusas/ordem-das-recusas';

/** O que a tela diz de um campo: as recusas do servidor, a falta local e a ligação com o campo. */
export interface EstadoDoCampo {
  readonly recusas: readonly RecusaOrdenada[];
  /** O que falta no valor atual; só some quando uma recusa ainda valendo já fala do campo. */
  readonly falta: string | null;
  readonly invalido: boolean;
  /** Os ids da falta e da recusa que descrevem o campo, ou `null` sem nenhum. */
  readonly descritoPor: string | null;
}

/** As recusas, todas a conferir de novo ou todas valendo. */
export function comEstadoDaConferencia(
  recusas: readonly RecusaOrdenada[],
  aConferir: boolean,
): readonly RecusaOrdenada[] {
  return recusas.map((recusa) => ({ ...recusa, aConferir }));
}

export function recusasParaOsAnexos(recusas: RecusasDaPublicacao) {
  return computed(() => comEstadoDaConferencia(recusas.recusas(), recusas.rascunhoAlterado()));
}

/** As recusas da última publicação a um campo, a conferir de novo quando o rascunho mudou depois delas. */
export function recusasNoCampo(
  recusas: readonly RecusaOrdenada[],
  campo: string,
  aConferir: boolean,
): readonly RecusaOrdenada[] {
  return comEstadoDaConferencia(
    recusas.filter((recusa) => recusa.campo === campo),
    aConferir,
  );
}

/**
 * A falta local e as recusas do campo. Só uma recusa que ainda vale substitui a falta local: a que
 * está a conferir de novo já foi tocada pela pessoa, e o valor de agora pode estar em branco.
 */
export function estadoDoCampo(
  idBase: string,
  recusas: readonly RecusaOrdenada[],
  faltaLocal: string | null,
): EstadoDoCampo {
  const ativa = haRecusaAtiva(recusas);
  const falta = ativa ? null : faltaLocal;
  return {
    recusas,
    falta,
    invalido: ativa || falta !== null,
    descritoPor: idsDoCampo(idBase, falta !== null, recusas.length > 0),
  };
}

function idsDoCampo(idBase: string, comFalta: boolean, comRecusa: boolean): string | null {
  return idsDeDescricao(comFalta ? `${idBase}-falta` : null, comRecusa ? `${idBase}-erro` : null);
}
