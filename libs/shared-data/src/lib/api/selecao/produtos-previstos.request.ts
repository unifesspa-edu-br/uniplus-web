import { HttpResourceRequest } from '@angular/common/http';
import { withVendorMime } from '@uniplus/shared-core/http';
import { rotasDoProcesso } from './rotas-do-processo';

/** Os itens que o edital do processo declara publicar, por fase e etapa. */
export function produtosPrevistosRequest(
  processoId: string,
  basePath: string,
): HttpResourceRequest {
  return {
    url: rotasDoProcesso(basePath).doProcesso(processoId, 'produtos-previstos'),
    context: withVendorMime('produtos-previstos-do-processo', 1),
  };
}
