import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  ApiResult,
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  withVendorMime,
} from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { Observable } from 'rxjs';
import {
  rotaDasConfirmacoes,
  type EtapaDaImportacao,
} from './confirmacoes-da-importacao-das-notas.request';
import type { components } from './schema';
import { SELECAO_BASE_PATH } from './tokens';

export type ConfirmacaoDaImportacaoDasNotasDto =
  components['schemas']['ConfirmacaoDaImportacaoDasNotasDto'];

/**
 * A presidência em exercício da banca confirma que a importação das notas terminou, e a
 * confirmação inicia o cálculo. Responde 201, ou 200 quando já havia uma que vale.
 */
@Injectable({ providedIn: 'root' })
export class ConfirmacoesDaImportacaoDasNotasApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);

  confirmar(
    etapa: EtapaDaImportacao,
    chave: HttpContext,
  ): Observable<ApiResult<ConfirmacaoDaImportacaoDasNotasDto>> {
    const context = withVendorMime('confirmacao-da-importacao-das-notas', 1)
      .set(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA, true)
      .set(IDEMPOTENCY_KEY_TOKEN, chave.get(IDEMPOTENCY_KEY_TOKEN));
    return this.http.post<ApiResult<ConfirmacaoDaImportacaoDasNotasDto>>(
      rotaDasConfirmacoes(this.basePath, etapa),
      null,
      { context },
    );
  }
}
