import type { HttpResourceRequest } from '@angular/common/http';
import { withVendorMime } from '@uniplus/shared-core/http';
import { rotasDoProcesso } from './rotas-do-processo';

/** GET `…/snapshot-vigente` — a configuração da versão publicada vigente do processo. */
export function snapshotVigenteRequest(basePath: string, id: string): HttpResourceRequest {
  return {
    url: rotasDoProcesso(basePath).doProcesso(id, 'snapshot-vigente'),
    context: withVendorMime('snapshot-vigente-processo-seletivo', 1),
  };
}
