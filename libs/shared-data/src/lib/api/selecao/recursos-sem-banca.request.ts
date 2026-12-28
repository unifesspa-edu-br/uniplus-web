import { HttpParams, type HttpResourceRequest } from '@angular/common/http';
import { janelaDaPagina, type JanelaDaPagina } from '@uniplus/shared-core/http';

import { contextoDaLeitura } from './cadastros-da-banca.request';
import type { LocalDosRecursosSemBanca } from './recursos-sem-banca.contrato';
import { rotasDoProcesso } from './rotas-do-processo';

export function rotaDosRecursosSemBanca(
  basePath: string,
  { processoId, faseId }: LocalDosRecursosSemBanca,
): string {
  const fase = ['fases', faseId, 'recursos-sem-banca'];
  return rotasDoProcesso(basePath).doProcesso(processoId, ...fase);
}

/** Cada leitura entrega dado de pessoa e fica registrada na API. */
export function recursosSemBancaRequest(
  basePath: string,
  local: LocalDosRecursosSemBanca,
  pagina: JanelaDaPagina,
): HttpResourceRequest {
  return {
    url: rotaDosRecursosSemBanca(basePath, local),
    params: janelaDaPagina(new HttpParams(), pagina).set('include_total', true),
    context: contextoDaLeitura('recurso-sem-banca'),
  };
}
