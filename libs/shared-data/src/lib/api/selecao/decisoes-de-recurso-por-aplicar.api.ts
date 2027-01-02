import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, buildVendorMimeAccept } from '@uniplus/shared-core/http';
import type { ItemDaClassificacao } from './calculos-da-classificacao.contrato';
import type { ReenvioDaDecisaoSobreNota } from './decisoes-de-recurso-por-aplicar.contrato';
import { rotaDasDecisoes } from './decisoes-de-recurso-por-aplicar.request';
import { SELECAO_BASE_PATH } from './tokens';

@Injectable({ providedIn: 'root' })
export class DecisoesDeRecursoPorAplicarApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);

  reenviar(
    item: ItemDaClassificacao,
    decisaoId: string,
    context: HttpContext,
  ): Observable<ApiResult<ReenvioDaDecisaoSobreNota>> {
    return this.http.post<ApiResult<ReenvioDaDecisaoSobreNota>>(
      rotaDasDecisoes(this.basePath, item, decisaoId, 'reenvios'),
      null,
      { headers: { Accept: buildVendorMimeAccept('reenvio-da-decisao-de-recurso', 1) }, context },
    );
  }
}
