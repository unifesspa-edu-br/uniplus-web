import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { type Observable } from 'rxjs';
import { type ApiResult, withVendorMime } from '@uniplus/shared-core/http';
import type { components } from './schema';
import { SELECAO_BASE_PATH } from './tokens';

export type MinhaDesignacaoDto = components['schemas']['MinhaDesignacaoDto'];

@Injectable({ providedIn: 'root' })
export class MinhasDesignacoesApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);

  listar(): Observable<ApiResult<readonly MinhaDesignacaoDto[]>> {
    return this.http.get<ApiResult<readonly MinhaDesignacaoDto[]>>(
      `${this.basePath}/api/selecao/minhas-designacoes`,
      { context: withVendorMime('minhas-designacoes', 1) },
    );
  }
}
