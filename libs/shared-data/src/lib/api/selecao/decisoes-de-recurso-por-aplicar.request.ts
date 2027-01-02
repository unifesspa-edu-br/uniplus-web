import { HttpParams, HttpResourceRequest } from '@angular/common/http';
import { janelaDaPagina, withVendorMime, type JanelaDaPagina } from '@uniplus/shared-core/http';
import type { ItemDaClassificacao } from './calculos-da-classificacao.contrato';
import { rotaDosCalculos } from './calculos-da-classificacao.request';

export function rotaDasDecisoes(
  basePath: string,
  item: ItemDaClassificacao,
  ...resto: string[]
): string {
  return rotaDosCalculos(basePath, item, 'decisoes-de-recurso-por-aplicar', ...resto);
}

export function decisoesDeRecursoPorAplicarRequest(
  item: ItemDaClassificacao,
  basePath: string,
  pagina: JanelaDaPagina = {},
): HttpResourceRequest {
  return {
    url: rotaDasDecisoes(basePath, item),
    params: janelaDaPagina(new HttpParams(), pagina),
    context: withVendorMime('decisao-de-recurso-por-aplicar', 1),
  };
}
