import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, buildVendorMimeAccept } from '@uniplus/shared-core/http';
import type {
  CalculoDaClassificacao,
  ItemDaClassificacao,
} from './calculos-da-classificacao.contrato';
import { rotaDosCalculos } from './calculos-da-classificacao.request';
import { SELECAO_BASE_PATH } from './tokens';

/** Cliente dos cálculos da classificação registrados para um item do edital. */
@Injectable({ providedIn: 'root' })
export class CalculosDaClassificacaoApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);

  /**
   * POST que calcula a classificação e a registra. A resposta é 201 para um cálculo novo e 200
   * quando nada mudou desde o último, que continua valendo. O contexto leva a `Idempotency-Key`.
   */
  calcular(
    item: ItemDaClassificacao,
    context: HttpContext,
  ): Observable<ApiResult<CalculoDaClassificacao>> {
    return this.http.post<ApiResult<CalculoDaClassificacao>>(
      rotaDosCalculos(this.basePath, item),
      null,
      {
        headers: { Accept: buildVendorMimeAccept('calculo-da-classificacao', 1) },
        context,
      },
    );
  }
}
