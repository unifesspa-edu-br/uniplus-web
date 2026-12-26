import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { type ApiResult, withVendorMime } from '@uniplus/shared-core/http';
import type { Observable } from 'rxjs';
import type { LocalDaDecisao } from './decisoes-da-homologacao.contrato';
import type {
  PedidoDoParecerDaClassificacao,
  ReciboDosPareceresDaClassificacaoDto,
} from './pareceres-da-classificacao.contrato';
import { rotaDosPareceresDaClassificacao } from './pareceres-da-classificacao.request';
import { SELECAO_BASE_PATH } from './tokens';

@Injectable({ providedIn: 'root' })
export class PareceresDaClassificacaoApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);

  /** O contexto traz a chave que impede registrar duas vezes o mesmo pedido. */
  emitir(
    local: LocalDaDecisao,
    pedido: PedidoDoParecerDaClassificacao,
    contexto: HttpContext,
  ): Observable<ApiResult<ReciboDosPareceresDaClassificacaoDto>> {
    return this.http.post<ApiResult<ReciboDosPareceresDaClassificacaoDto>>(
      rotaDosPareceresDaClassificacao(this.basePath, local),
      pedido,
      { context: withVendorMime('parecer-da-classificacao', 1, contexto) },
    );
  }
}
