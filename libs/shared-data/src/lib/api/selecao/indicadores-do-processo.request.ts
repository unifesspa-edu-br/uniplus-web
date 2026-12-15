import { HttpResourceRequest } from '@angular/common/http';
import { withVendorMime } from '@uniplus/shared-core/http';
import { rotasDoProcesso } from './rotas-do-processo';

export function indicadoresDoProcessoRequest(basePath: string, id: string): HttpResourceRequest {
  return {
    url: rotasDoProcesso(basePath).doProcesso(id, 'indicadores'),
    context: withVendorMime('indicadores-do-processo', 1),
  };
}
