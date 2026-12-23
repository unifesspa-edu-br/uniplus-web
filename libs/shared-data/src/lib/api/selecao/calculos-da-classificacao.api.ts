import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, buildVendorMimeAccept } from '@uniplus/shared-core/http';
import type {
  CalculoDaClassificacao,
  ItemDaClassificacao,
} from './calculos-da-classificacao.contrato';
import { rotasDoProcesso } from './rotas-do-processo';
import { SELECAO_BASE_PATH } from './tokens';

/** Cliente dos cálculos da classificação registrados para um item do edital. */
@Injectable({ providedIn: 'root' })
export class CalculosDaClassificacaoApi {
  private readonly http = inject(HttpClient);
  private readonly rotas = rotasDoProcesso(inject(SELECAO_BASE_PATH));

  /**
   * POST que calcula a classificação e a registra. A resposta é 201 para um cálculo novo e 200
   * quando nada mudou desde o último, que continua valendo. O contexto leva a `Idempotency-Key`.
   */
  calcular(
    item: ItemDaClassificacao,
    context: HttpContext,
  ): Observable<ApiResult<CalculoDaClassificacao>> {
    return this.http.post<ApiResult<CalculoDaClassificacao>>(this.rota(item), null, {
      headers: { Accept: buildVendorMimeAccept('calculo-da-classificacao', 1) },
      context,
    });
  }

  private rota(item: ItemDaClassificacao): string {
    return this.rotas.doProcesso(
      item.processoId,
      'produtos-previstos',
      item.produtoId,
      'calculos-da-classificacao',
    );
  }
}
