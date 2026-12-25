import type { HttpResourceRequest } from '@angular/common/http';
import { comRecusaDePermissaoTratadaNaChamada, withVendorMime } from '@uniplus/shared-core/http';

import type { LocalDaPortaria } from './portarias.contrato';
import { rotasDoProcesso } from './rotas-do-processo';

function pedirLeitura(url: string, recurso: string): HttpResourceRequest {
  return { url, context: withVendorMime(recurso, 1, comRecusaDePermissaoTratadaNaChamada()) };
}

/**
 * GET `…/portarias` — as portarias do processo, sem dado pessoal. Com a análise, só as que a
 * cobrem.
 */
export function portariasRequest(
  basePath: string,
  processoId: string,
  analiseId?: string,
): HttpResourceRequest {
  const url = rotasDoProcesso(basePath).doProcesso(processoId, 'portarias');
  const pedido = pedirLeitura(url, 'portarias-de-designacao');
  return analiseId === undefined ? pedido : { ...pedido, params: { analiseId } };
}

/** GET `…/portarias/{portariaId}` — a portaria com as pessoas; a API registra quem leu. */
export function portariaRequest(
  basePath: string,
  { processoId, portariaId }: LocalDaPortaria,
): HttpResourceRequest {
  const url = rotasDoProcesso(basePath).doProcesso(processoId, 'portarias', portariaId);
  return pedirLeitura(url, 'portaria-de-designacao');
}
