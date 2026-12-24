import { HttpParams, type HttpResourceRequest } from '@angular/common/http';
import { comRecusaDePermissaoTratadaNaChamada, withVendorMime } from '@uniplus/shared-core/http';
import type { FiltrosDoResumo, LocalDaChamada } from './indicacao-da-banca.contrato';
import type { LocalDaFase } from './modo-de-distribuicao.contrato';
import { rotasDoProcesso } from './rotas-do-processo';

export function rotaDaChamada(
  basePath: string,
  local: LocalDaChamada,
  ...segmentos: readonly string[]
): string {
  const { processoId, faseId, chamadaId } = local;
  const daChamada = ['fases', faseId, 'chamadas', chamadaId, ...segmentos];
  return rotasDoProcesso(basePath).doProcesso(processoId, ...daChamada);
}

export const DA_RELACAO = 'convocacoes-da-analise';

function paramsDoResumo(analiseId: string, filtros: FiltrosDoResumo): HttpParams {
  const escolhidos = Object.entries(filtros).filter(([, valor]) => valor !== null);
  return new HttpParams({ fromObject: { analiseId, ...Object.fromEntries(escolhidos) } });
}

const doResumo = () =>
  withVendorMime('resumo-das-convocacoes-da-analise', 1, comRecusaDePermissaoTratadaNaChamada());

/** GET `…/convocacoes-da-analise/resumo` — quantidades por situação e opções dos filtros. */
export function resumoDasConvocacoesRequest(
  basePath: string,
  { processoId, faseId }: LocalDaFase,
  analiseId: string,
  filtros: FiltrosDoResumo,
): HttpResourceRequest {
  const daFase = ['fases', faseId, DA_RELACAO, 'resumo'];
  return {
    url: rotasDoProcesso(basePath).doProcesso(processoId, ...daFase),
    params: paramsDoResumo(analiseId, filtros),
    context: doResumo(),
  };
}
