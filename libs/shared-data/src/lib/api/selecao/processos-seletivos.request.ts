import { HttpParams, HttpResourceRequest } from '@angular/common/http';
import {
  janelaDaPagina,
  withVendorMime,
  type JanelaDaPagina,
  comRecusaDePermissaoTratadaNaChamada,
} from '@uniplus/shared-core/http';
import { rotasDoProcesso } from './rotas-do-processo';

/** Listagem de processos seletivos por cursor, para a tela que lê por signals. */
export function processosSeletivosRequest(
  basePath: string,
  pagina: JanelaDaPagina = {},
): HttpResourceRequest {
  return {
    url: rotasDoProcesso(basePath).colecao(),
    params: janelaDaPagina(new HttpParams(), pagina),
    context: withVendorMime('processo-seletivo', 1, comRecusaDePermissaoTratadaNaChamada()),
  };
}
