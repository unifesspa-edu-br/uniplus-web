import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, withVendorMime } from '@uniplus/shared-core/http';
import type {
  SituacaoDoParecerNaApuracao,
  SugestaoNaApuracao,
} from './apuracao-da-homologacao.contrato';
import { rotasDoProcesso } from './rotas-do-processo';
import { SELECAO_BASE_PATH } from './tokens';

@Injectable({ providedIn: 'root' })
export class VocabulariosDaApuracaoApi {
  private readonly http = inject(HttpClient);
  private readonly rotas = rotasDoProcesso(inject(SELECAO_BASE_PATH));

  listarSugestoes(): Observable<ApiResult<readonly SugestaoNaApuracao[]>> {
    return this.http.get<ApiResult<readonly SugestaoNaApuracao[]>>(
      this.rotas.doVocabulario('sugestoes-apuracao'),
      { context: withVendorMime('sugestao-apuracao', 1) },
    );
  }

  listarSituacoesDoParecer(): Observable<ApiResult<readonly SituacaoDoParecerNaApuracao[]>> {
    return this.http.get<ApiResult<readonly SituacaoDoParecerNaApuracao[]>>(
      this.rotas.doVocabulario('situacoes-parecer-apuracao'),
      { context: withVendorMime('situacao-parecer-apuracao', 1) },
    );
  }
}
