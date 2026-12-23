import type { ProblemDetails } from '@uniplus/shared-core/http';
import { recusaVista, type RecusaDoCampo } from '@uniplus/shared-ui/components';

/** As recusas da chamada mostram o texto da própria API. */
export const TEXTOS_DA_CHAMADA = { prefixos: ['uniplus.ingresso.chamada.'], textos: {} };

const DO_NUMERO: ReadonlySet<string> = new Set([
  'uniplus.ingresso.chamada.numero_invalido',
  'uniplus.ingresso.chamada.numero_ja_usado',
]);

export interface RecusasDaProposta {
  /** Vão junto do campo do número. */
  readonly numero: readonly RecusaDoCampo[];
  /** Impedem a chamada, seja qual for o número. */
  readonly gerais: readonly RecusaDoCampo[];
}

export function separarRecusasDaProposta(problema: ProblemDetails | null): RecusasDaProposta {
  const causas = recusaVista(
    problema && { problema, incerta: false },
    {},
    TEXTOS_DA_CHAMADA,
  ).gerais;
  return {
    numero: causas.filter((causa) => DO_NUMERO.has(causa.codigo)),
    gerais: causas.filter((causa) => !DO_NUMERO.has(causa.codigo)),
  };
}
