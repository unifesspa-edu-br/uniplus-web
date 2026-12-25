import type { HttpResourceRequest } from '@angular/common/http';
import { comRecusaDePermissaoTratadaNaChamada, withVendorMime } from '@uniplus/shared-core/http';
import type { LocalDosConvocados } from './convocados-da-avaliacao-biopsicossocial.contrato';
import { rotasDoProcesso } from './rotas-do-processo';

export const DOS_CONVOCADOS = 'convocados-da-avaliacao-biopsicossocial';

function leitura(url: string, recurso: string): HttpResourceRequest {
  return { url, context: withVendorMime(recurso, 1, comRecusaDePermissaoTratadaNaChamada()) };
}

/** GET `…/convocados-da-avaliacao-biopsicossocial/chamadas` — as chamadas que têm a lista. */
export function chamadasDosConvocadosRequest(
  basePath: string,
  processoId: string,
): HttpResourceRequest {
  const url = rotasDoProcesso(basePath).doProcesso(processoId, DOS_CONVOCADOS, 'chamadas');
  return leitura(url, 'chamadas-da-avaliacao-biopsicossocial');
}

/** GET `…/chamadas/{id}/convocados-…/resumo` — totais e opções dos filtros da chamada inteira. */
export function resumoDosConvocadosRequest(
  basePath: string,
  { processoId, chamadaId }: LocalDosConvocados,
): HttpResourceRequest {
  const daChamada = ['chamadas', chamadaId, DOS_CONVOCADOS, 'resumo'];
  const url = rotasDoProcesso(basePath).doProcesso(processoId, ...daChamada);
  return leitura(url, 'resumo-dos-convocados-da-avaliacao-biopsicossocial');
}
