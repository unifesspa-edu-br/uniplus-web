import { HttpParams, type HttpResourceRequest } from '@angular/common/http';
import {
  comTotalNaPrimeiraPagina,
  janelaDaPagina,
  withVendorMime,
  type JanelaDaPagina,
} from '@uniplus/shared-core/http';

import type { ItemDaClassificacao } from './calculos-da-classificacao.contrato';
import { rotaDosCalculos } from './calculos-da-classificacao.request';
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
    url: rotaDosCalculos(basePath, consulta, 'pendencias'),
    params: comTotalNaPrimeiraPagina(params),
    context: withVendorMime('pendencia-do-calculo-da-classificacao', 1),
  };
}
