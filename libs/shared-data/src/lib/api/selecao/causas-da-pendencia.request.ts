import { HttpResourceRequest } from '@angular/common/http';
import { withVendorMime } from '@uniplus/shared-core/http';
import { rotasDoProcesso } from './rotas-do-processo';
import type { components } from './schema';

/** Uma causa que impede o cálculo, como o vocabulário da API a nomeia e explica. */
export type CausaDaPendenciaNoVocabulario =
  components['schemas']['CausaDaPendenciaDoCalculoComDescricao'];

export function causasDaPendenciaRequest(basePath: string): HttpResourceRequest {
  return {
    url: rotasDoProcesso(basePath).doVocabulario('causas-pendencia-calculo'),
    context: withVendorMime('causa-pendencia-calculo', 1),
  };
}
