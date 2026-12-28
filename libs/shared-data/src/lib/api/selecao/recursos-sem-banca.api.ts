import { HttpClient, type HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { ApiResult } from '@uniplus/shared-core/http';
import type { Observable } from 'rxjs';

import type { IndicarBancaDoRecursoRequest } from './recursos-sem-banca.contrato';
import { rotasDoProcesso } from './rotas-do-processo';
import { SELECAO_BASE_PATH } from './tokens';

@Injectable({ providedIn: 'root' })
export class RecursosSemBancaApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);

  /** POST sem corpo: a API escolhe a banca. O `contexto` leva a chave de idempotência do envio. */
  encaminhar(
    processoId: string,
    julgamentoId: string,
    contexto: HttpContext,
  ): Observable<ApiResult<void>> {
    const url = rotasDoProcesso(this.basePath).doProcesso(
      processoId,
      'julgamentos-de-recurso',
      julgamentoId,
      'encaminhamentos',
    );
    return this.http.post<ApiResult<void>>(url, null, { context: contexto });
  }

  indicarBanca(
    processoId: string,
    julgamentoId: string,
    bancaId: string,
    contexto: HttpContext,
  ): Observable<ApiResult<void>> {
    const url = rotasDoProcesso(this.basePath).doProcesso(
      processoId,
      'julgamentos-de-recurso',
      julgamentoId,
      'indicacoes-de-banca',
    );
    const pedido: IndicarBancaDoRecursoRequest = { bancaId };
    return this.http.post<ApiResult<void>>(url, pedido, { context: contexto });
  }
}
