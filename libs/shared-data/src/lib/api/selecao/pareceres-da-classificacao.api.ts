import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { type ApiResult, janelaDaPagina, withVendorMime } from '@uniplus/shared-core/http';
import type { Observable } from 'rxjs';
import type { IdentificadorDaInscricaoDto } from './apuracao-da-homologacao.contrato';
import type { LocalDaDecisao } from './decisoes-da-homologacao.contrato';
import { INSCRICOES_POR_PEDIDO } from './limite-do-pedido';
import type {
  ConsultaDosPareceres,
  PedidoDoParecerDaClassificacao,
  ReciboDosPareceresDaClassificacaoDto,
} from './pareceres-da-classificacao.contrato';
import {
  paramsDosPareceres,
  rotaDosPareceresDaClassificacao,
} from './pareceres-da-classificacao.request';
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

  /** As inscrições do filtro, para o parecer em conjunto; cada página traz até um pedido inteiro. */
  identificadores(
    local: LocalDaDecisao,
    consulta: ConsultaDosPareceres,
    cursor?: string,
  ): Observable<ApiResult<readonly IdentificadorDaInscricaoDto[]>> {
    return this.http.get<ApiResult<readonly IdentificadorDaInscricaoDto[]>>(
      `${rotaDosPareceresDaClassificacao(this.basePath, local)}/identificadores`,
      {
        params: janelaDaPagina(paramsDosPareceres(consulta), { cursor }, INSCRICOES_POR_PEDIDO),
        context: withVendorMime('identificador-da-inscricao-com-parecer', 1),
      },
    );
  }
}
