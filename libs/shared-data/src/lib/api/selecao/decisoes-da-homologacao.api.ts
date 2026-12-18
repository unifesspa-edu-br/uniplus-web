import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult } from '@uniplus/shared-core/http';
import type {
  LocalDaDecisao,
  PedidoDeParecer,
  ReciboDoParecer,
} from './decisoes-da-homologacao.contrato';
import { rotasDoProcesso } from './rotas-do-processo';
import { SELECAO_BASE_PATH } from './tokens';

@Injectable({ providedIn: 'root' })
export class DecisoesDaHomologacaoApi {
  private readonly http = inject(HttpClient);
  private readonly rotas = rotasDoProcesso(inject(SELECAO_BASE_PATH));

  decidir(
    local: LocalDaDecisao,
    pedido: PedidoDeParecer,
    context: HttpContext,
  ): Observable<ApiResult<ReciboDoParecer>> {
    return this.http.post<ApiResult<ReciboDoParecer>>(this.rota(local), pedido, {
      headers: { Accept: 'application/json' },
      context,
    });
  }

  private rota(local: LocalDaDecisao): string {
    return this.rotas.doProcesso(
      local.processoId,
      'fases',
      local.faseId,
      'bancas',
      local.bancaId,
      'decisoes-da-homologacao',
    );
  }
}
