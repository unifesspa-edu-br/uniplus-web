import type { HttpResourceRequest } from '@angular/common/http';
import { comRecusaDePermissaoTratadaNaChamada, withVendorMime } from '@uniplus/shared-core/http';
import type { LocalDaFase } from './modo-de-distribuicao.contrato';
import { rotasDoProcesso } from './rotas-do-processo';

/**
 * GET `…/fases/{faseId}/analises-com-bancas` — as análises da fase e das etapas dela. A recusa de
 * permissão fica na tela de quem lê.
 */
export function analisesComBancasRequest(
  basePath: string,
  local: LocalDaFase,
): HttpResourceRequest {
  return {
    url: rotasDoProcesso(basePath).doProcesso(
      local.processoId,
      'fases',
      local.faseId,
      'analises-com-bancas',
    ),
    context: withVendorMime('analises-com-bancas', 1, comRecusaDePermissaoTratadaNaChamada()),
  };
}
