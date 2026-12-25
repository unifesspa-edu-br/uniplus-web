import type { ProblemDetails } from '@uniplus/shared-core/http';

import type { FormularioDoPeriodo } from './formulario-da-banca';

/** A API aponta o período pela posição dele no que foi enviado, a partir de zero. */
const CAMPO_DO_PERIODO = /^periodosDeTrabalho\[(\d+)\]$/;

export type RecusasDosPeriodos = ReadonlyMap<FormularioDoPeriodo, string>;

/**
 * As recusas de cada período, presas à linha enviada: retirar ou acrescentar outra depois não muda
 * de qual linha se fala.
 */
export function recusasDosPeriodos(
  problema: ProblemDetails | null | undefined,
  enviados: readonly FormularioDoPeriodo[],
): RecusasDosPeriodos {
  const recusas = new Map<FormularioDoPeriodo, string>();
  for (const { field, message } of problema?.errors ?? []) {
    const periodo = enviados[Number(CAMPO_DO_PERIODO.exec(field ?? '')?.[1])];
    if (periodo === undefined) continue;
    const anterior = recusas.get(periodo);
    recusas.set(periodo, anterior === undefined ? message : `${anterior} ${message}`);
  }
  return recusas;
}
