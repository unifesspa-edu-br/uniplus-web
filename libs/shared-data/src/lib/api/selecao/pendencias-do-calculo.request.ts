import { HttpParams, type HttpResourceRequest } from '@angular/common/http';
import { janelaDaPagina, withVendorMime, type JanelaDaPagina } from '@uniplus/shared-core/http';

import type { ItemDaClassificacao } from './calculos-da-classificacao.contrato';
import { rotasDoProcesso } from './rotas-do-processo';
import type { components } from './schema';

export type PendenciaDaInscricaoNoCalculoDto =
  components['schemas']['PendenciaDaInscricaoNoCalculoDto'];

/** A consulta é de um item do edital e de uma causa por vez. */
export interface ConsultaDasPendencias extends ItemDaClassificacao {
  readonly causa: components['schemas']['CausaDaPendenciaDoCalculoCodigo'];
}

/** GET paginado das inscrições que impedem o cálculo; o total é pedido só na primeira página. */
export function pendenciasDoCalculoRequest(
  basePath: string,
  consulta: ConsultaDasPendencias,
  pagina: JanelaDaPagina,
): HttpResourceRequest {
  const params = janelaDaPagina(new HttpParams().set('causa', consulta.causa), pagina);
  return {
    url: rota(basePath, consulta),
    params: params.has('cursor') ? params : params.set('include_total', true),
    context: withVendorMime('pendencia-do-calculo-da-classificacao', 1),
  };
}

function rota(basePath: string, { processoId, produtoId }: ItemDaClassificacao): string {
  const calculos = ['produtos-previstos', produtoId, 'calculos-da-classificacao'];
  return rotasDoProcesso(basePath).doProcesso(processoId, ...calculos, 'pendencias');
}
