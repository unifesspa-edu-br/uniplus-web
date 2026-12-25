import type { HttpResourceRequest } from '@angular/common/http';
import { comRecusaDePermissaoTratadaNaChamada, withVendorMime } from '@uniplus/shared-core/http';
import { rotasDoProcesso } from './rotas-do-processo';

/**
 * GET `…/analises-com-bancas` — as análises de todas as fases e etapas do processo publicado. A
 * recusa de permissão fica na tela de quem lê.
 */
export function analisesComBancasDoProcessoRequest(
  basePath: string,
  processoId: string,
): HttpResourceRequest {
  return {
    url: rotasDoProcesso(basePath).doProcesso(processoId, 'analises-com-bancas'),
    context: withVendorMime(
      'analises-com-bancas-do-processo',
      1,
      comRecusaDePermissaoTratadaNaChamada(),
    ),
  };
}
