import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, withVendorMime, janelaDaPagina } from '@uniplus/shared-core/http';
import type { components } from './schema';
import { CONFIGURACAO_BASE_PATH } from './tokens';

export type ModalidadeDto = components['schemas']['ModalidadeDto'];
export type AtualizarModalidadeCommand = components['schemas']['AtualizarModalidadeCommand'];

/**
 * Filtro de listagem de Modalidades (cursor pagination bidirecional, ADR-0026/0089).
 * A filtragem por Natureza/busca é client-side sobre a página carregada — o
 * contrato de listagem não expõe filtros de query além de cursor/limit/direction.
 */
export interface ModalidadesQuery {
  readonly cursor?: string;
  readonly direction?: 'next' | 'prev';
  readonly limit?: number;
}

/**
 * Consulta modalidades e altera nome, descrição e base legal. O código é
 * entregue pelo sistema e não muda; criação e remoção não existem.
 */
@Injectable({ providedIn: 'root' })
export class ModalidadesApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(CONFIGURACAO_BASE_PATH);

  /** GET `/api/configuracao/modalidades` — lista paginada por cursor (ADR-0026/0089). */
  listar(query: ModalidadesQuery = {}): Observable<ApiResult<readonly ModalidadeDto[]>> {
    return this.http.get<ApiResult<readonly ModalidadeDto[]>>(
      `${this.basePath}/api/configuracao/modalidades`,
      { params: janelaDaPagina(new HttpParams(), query), context: withVendorMime('modalidade', 1) },
    );
  }

  /**
   * Substitui nome, descrição e base legal. Omitir descrição ou base legal
   * apaga o valor gravado. A atualização exige uma chave de idempotência.
   */
  atualizar(
    id: string,
    command: AtualizarModalidadeCommand,
    context: HttpContext,
  ): Observable<ApiResult<void>> {
    return this.http.put<ApiResult<void>>(
      `${this.basePath}/api/configuracao/admin/modalidades/${encodeURIComponent(id)}`,
      command,
      { context },
    );
  }
}
