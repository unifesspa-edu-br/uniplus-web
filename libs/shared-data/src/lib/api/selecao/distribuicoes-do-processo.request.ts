import { HttpResourceRequest } from '@angular/common/http';
import { withVendorMime } from '@uniplus/shared-core/http';
import { rotasDoProcesso } from './rotas-do-processo';

export function distribuicoesDoProcessoRequest(basePath: string, id: string): HttpResourceRequest {
  return {
    url: rotasDoProcesso(basePath).doProcesso(id, 'distribuicoes'),
    context: withVendorMime('distribuicoes-do-processo', 1),
  };
}
